/**
 * Création d'une commande depuis le téléphone du client.
 *
 * Garanties :
 *  - le total est recalculé à partir des prix en base (jamais ceux du client) ;
 *  - idempotence : un même `clientToken` ne crée jamais deux commandes ;
 *  - anti-abus : au plus 5 commandes par table toutes les 2 minutes (vérifié en base) ;
 *  - numéro court remis à zéro chaque jour, attribué sous verrou (pas de doublon) ;
 *  - les moyens de paiement désactivés par le restaurant sont refusés côté serveur.
 */
import { and, count, eq, gte, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { commandes, lignesCommande, paiements, plats, restaurants, tables, type Commande } from "@/db/schema";
import { debutJournee } from "@/lib/dates";
import { ErreurHttp } from "@/lib/erreurs";
import { getPaymentProvider } from "@/lib/payment";
import { getReglages } from "@/lib/reglages";
import { choisirRepere, nettoyerNomClient } from "./repere";
import { statutPaiementInitial, type ModePaiement, type StatutCommande, type StatutPaiement } from "./statuts";
import { calculerTotal, construireLignes, formaterNumero, type LigneDemandee } from "./total";

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type EntreeCommande = {
  slug: string;
  tableNumero?: number;
  /** Commande à distance (à emporter) : obligatoirement payée en ligne. */
  aEmporter?: boolean;
  lignes: LigneDemandee[];
  note?: string;
  /** Prénom ou repère libre donné par le client (facultatif). */
  nomClient?: string;
  modePaiement: ModePaiement;
  clientToken: string;
  baseUrl: string;
};

export type ResultatCommande = {
  commandeId: number;
  numero: string;
  /** Repère de table (A, B, C…) attribué à cette commande. */
  repere: string | null;
  statut: StatutCommande;
  statutPaiement: StatutPaiement;
  urlSuivi: string;
  /** Présent si un paiement Mobile Money doit être effectué. */
  urlPaiement: string | null;
  dejaExistante: boolean;
};

const MAX_COMMANDES_PAR_TABLE = 5;
const FENETRE_TABLE_MS = 2 * 60 * 1000;

function estViolationUnicite(erreur: unknown): boolean {
  const e = erreur as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/**
 * Prochain numéro court du jour (« 001 », « 002 »…).
 * À appeler DANS une transaction : le verrou sur la ligne du restaurant
 * empêche deux commandes simultanées de recevoir le même numéro.
 */
export async function numeroSuivant(tx: Transaction, restaurantId: number): Promise<string> {
  await tx.execute(sql`select id from ${restaurants} where ${restaurants.id} = ${restaurantId} for update`);
  const [duJour] = await tx
    .select({ n: count() })
    .from(commandes)
    .where(and(eq(commandes.restaurantId, restaurantId), gte(commandes.creeLe, debutJournee())));
  return formaterNumero((duJour?.n ?? 0) + 1);
}

/**
 * Premier repère de table libre (A, B, C…) parmi les clients encore « présents » :
 * commandes en cours, ou servies depuis moins de 20 min. Les commandes annulées
 * libèrent leur repère. À appeler DANS la transaction (après `numeroSuivant`, qui
 * verrouille le restaurant) : deux clients simultanés n'obtiennent jamais le même repère.
 */
export async function repereLibre(tx: Transaction, restaurantId: number, tableNumero: number): Promise<string> {
  const il_y_a_3h = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const il_y_a_20min = new Date(Date.now() - 20 * 60 * 1000);
  const presentes = await tx
    .select({ repere: commandes.repere })
    .from(commandes)
    .where(
      and(
        eq(commandes.restaurantId, restaurantId),
        eq(commandes.tableNumero, tableNumero),
        gte(commandes.creeLe, il_y_a_3h),
        or(
          inArray(commandes.statut, ["nouvelle", "en_preparation", "prete"]),
          and(eq(commandes.statut, "servie"), gte(commandes.misAJourLe, il_y_a_20min)),
        ),
      ),
    );
  return choisirRepere(presentes.map((l) => l.repere));
}

export async function creerCommande(entree: EntreeCommande): Promise<ResultatCommande> {
  const [restaurant] = await db
    .select()
    .from(restaurants)
    .where(and(eq(restaurants.slug, entree.slug), eq(restaurants.actif, true)))
    .limit(1);
  if (!restaurant) throw new ErreurHttp(404, "Restaurant introuvable.");

  const aEmporter = entree.aEmporter === true;
  // Commande à distance : paiement en ligne (Mobile Money) uniquement, aucune table.
  if (aEmporter && entree.modePaiement !== "mobile_money") {
    throw new ErreurHttp(422, "Les commandes à distance se règlent uniquement en ligne par Mobile Money.");
  }
  if (!aEmporter && !entree.tableNumero) {
    throw new ErreurHttp(400, "Numéro de table manquant. Rescannez le QR code de votre table.");
  }

  const table = aEmporter
    ? null
    : ((await db
        .select()
        .from(tables)
        .where(and(eq(tables.restaurantId, restaurant.id), eq(tables.numero, entree.tableNumero!)))
        .limit(1))[0] ?? null);
  if (!aEmporter && !table) throw new ErreurHttp(404, "Table introuvable. Rescannez le QR code.");

  const token = encodeURIComponent(entree.clientToken);
  const urlSuivi = (id: number) => `${entree.baseUrl}/restaurant/${restaurant.slug}/commande/${id}?t=${token}`;
  const urlSimulation = (id: number) => `${entree.baseUrl}/restaurant/${restaurant.slug}/paiement/${id}?t=${token}`;

  const formater = async (c: Commande, dejaExistante: boolean): Promise<ResultatCommande> => {
    let urlPaiement: string | null = null;
    if (c.modePaiement === "mobile_money" && c.statutPaiement === "mm_en_attente" && c.referencePaiement) {
      const [p] = await db.select().from(paiements).where(eq(paiements.reference, c.referencePaiement)).limit(1);
      urlPaiement = p?.urlPaiement ?? null;
    }
    return {
      commandeId: c.id,
      numero: c.numero,
      repere: c.repere,
      statut: c.statut,
      statutPaiement: c.statutPaiement,
      urlSuivi: urlSuivi(c.id),
      urlPaiement,
      dejaExistante,
    };
  };

  // 1. Idempotence : la commande existe déjà pour ce jeton → on la renvoie.
  const [existante] = await db.select().from(commandes).where(eq(commandes.clientToken, entree.clientToken)).limit(1);
  if (existante) return formater(existante, true);

  // 2. Moyens de paiement acceptés par ce restaurant.
  const reglages = await getReglages(restaurant.id);
  if (entree.modePaiement === "cash" && !reglages.accepteCash) {
    throw new ErreurHttp(422, "Le paiement en espèces n'est pas proposé ici. Choisissez Mobile Money.");
  }
  if (entree.modePaiement === "mobile_money" && !reglages.accepteMobileMoney) {
    throw new ErreurHttp(422, "Le paiement Mobile Money n'est pas proposé ici. Choisissez les espèces.");
  }

  // 3. Anti-abus par table (fiable même en serverless car vérifié en base).
  const [recentes] = await db
    .select({ n: count() })
    .from(commandes)
    .where(
      and(
        eq(commandes.restaurantId, restaurant.id),
        aEmporter ? eq(commandes.aEmporter, true) : eq(commandes.tableId, table!.id),
        gte(commandes.creeLe, new Date(Date.now() - FENETRE_TABLE_MS)),
      ),
    );
  if ((recentes?.n ?? 0) >= MAX_COMMANDES_PAR_TABLE) {
    throw new ErreurHttp(429, "Trop de commandes pour cette table. Patientez une minute.");
  }

  // 4. Relecture des plats en base, filtrés par restaurant → lignes figées + total.
  const ids = [...new Set(entree.lignes.map((l) => l.platId))];
  const platsEnBase = await db
    .select({
      id: plats.id,
      restaurantId: plats.restaurantId,
      nom: plats.nom,
      prix: plats.prix,
      disponible: plats.disponible,
    })
    .from(plats)
    .where(and(eq(plats.restaurantId, restaurant.id), inArray(plats.id, ids)));
  const lignes = construireLignes(entree.lignes, platsEnBase, restaurant.id); // lance ErreurCommande
  const total = calculerTotal(lignes);
  const note = entree.note?.trim() ? entree.note.trim() : null;

  // 5. Insertion sous verrou du restaurant pour un numéro du jour sans doublon.
  let creee: Commande;
  try {
    creee = await db.transaction(async (tx) => {
      const numero = await numeroSuivant(tx, restaurant.id);
      const repere = table ? await repereLibre(tx, restaurant.id, table.numero) : null;
      const [c] = await tx
        .insert(commandes)
        .values({
          restaurantId: restaurant.id,
          tableId: table ? table.id : null,
          tableNumero: table ? table.numero : 0,
          aEmporter,
          numero,
          repere: table ? repere : null,
          nomClient: nettoyerNomClient(entree.nomClient),
          statut: "nouvelle",
          modePaiement: entree.modePaiement,
          statutPaiement: statutPaiementInitial(entree.modePaiement),
          total,
          note,
          clientToken: entree.clientToken,
          estSimulee: false,
        })
        .returning();

      await tx.insert(lignesCommande).values(
        lignes.map((l) => ({ commandeId: c!.id, platId: l.platId, nom: l.nom, prix: l.prix, quantite: l.quantite })),
      );
      return c!;
    });
  } catch (erreur) {
    // Double clic simultané : la 2e insertion viole l'unicité du jeton → on renvoie la 1re.
    if (estViolationUnicite(erreur)) {
      const [deja] = await db.select().from(commandes).where(eq(commandes.clientToken, entree.clientToken)).limit(1);
      if (deja) return formater(deja, true);
    }
    throw erreur;
  }

  // 6. Paiement Mobile Money : création chez le fournisseur.
  let urlPaiement: string | null = null;
  if (entree.modePaiement === "mobile_money") {
    const fournisseur = getPaymentProvider();
    const paiement = await fournisseur.creerPaiement({
      commandeId: creee.id,
      numeroCommande: creee.numero,
      montant: total,
      devise: restaurant.devise,
      description: `Commande ${creee.numero} · ${restaurant.nom} · ${aEmporter ? "À emporter" : `Table ${table!.numero}`}`,
      urlRetour: urlSuivi(creee.id),
      urlSimulation: urlSimulation(creee.id),
    });
    await db.insert(paiements).values({
      commandeId: creee.id,
      fournisseur: fournisseur.id,
      reference: paiement.reference,
      montant: total,
      statut: "en_attente",
      urlPaiement: paiement.urlPaiement,
    });
    await db.update(commandes).set({ referencePaiement: paiement.reference }).where(eq(commandes.id, creee.id));
    urlPaiement = paiement.urlPaiement;
  }

  return {
    commandeId: creee.id,
    numero: creee.numero,
    repere: creee.repere,
    statut: creee.statut,
    statutPaiement: creee.statutPaiement,
    urlSuivi: urlSuivi(creee.id),
    urlPaiement,
    dejaExistante: false,
  };
}
