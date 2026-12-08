/**
 * Lecture et mise à jour des commandes (cuisine, suivi client, administration).
 * Toutes les fonctions reçoivent `restaurantId` et filtrent dessus.
 */
import { and, asc, desc, eq, gte, ilike, inArray, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { commandes, lignesCommande, utilisateurs, type Commande } from "@/db/schema";
import { ErreurHttp } from "@/lib/erreurs";
import type { CommandeDto } from "@/lib/types";
import {
  MESSAGE_REFUS_ENCAISSEMENT,
  messageRefusStatut,
  roleAutoriseEncaissement,
  roleAutoriseStatut,
  type RoleActeur,
} from "./permissions";
import { erreurAvantPreparation, peutEncaisserCash, transitionAutorisee, type ModePaiement, type StatutCommande } from "./statuts";

/** Nom affiché d'un membre de l'équipe (les identifiants sont stockés en minuscules). */
function libelleMembre(identifiant: string, role: string): string {
  if (role === "patron") return "Patron";
  if (identifiant === role) return "Code commun";
  return identifiant.replace(/(^|[ '-])(\p{L})/gu, (_m, sep: string, lettre: string) => sep + lettre.toUpperCase());
}

/** Noms des membres cités dans une liste de commandes (préparé par, servi par). */
async function nomsEquipe(liste: Commande[]): Promise<Map<number, string>> {
  const ids = new Set<number>();
  for (const c of liste) {
    if (c.preparePar) ids.add(c.preparePar);
    if (c.serviPar) ids.add(c.serviPar);
  }
  const noms = new Map<number, string>();
  if (ids.size === 0) return noms;
  const membres = await db
    .select({ id: utilisateurs.id, identifiant: utilisateurs.identifiant, role: utilisateurs.role })
    .from(utilisateurs)
    .where(inArray(utilisateurs.id, [...ids]));
  for (const m of membres) noms.set(m.id, libelleMembre(m.identifiant, m.role));
  return noms;
}

/**
 * Attache les lignes à une liste de commandes et renvoie des DTO sérialisables.
 * `avecEquipe` ajoute « préparé par » et « servi par » : réservé aux vues du personnel,
 * jamais au suivi client.
 */
export async function attacherLignes(liste: Commande[], avecEquipe = false): Promise<CommandeDto[]> {
  if (liste.length === 0) return [];
  const noms = avecEquipe ? await nomsEquipe(liste) : null;
  const lignes = await db
    .select()
    .from(lignesCommande)
    .where(
      inArray(
        lignesCommande.commandeId,
        liste.map((c) => c.id),
      ),
    )
    .orderBy(asc(lignesCommande.id));

  const parCommande = new Map<number, CommandeDto["lignes"]>();
  for (const l of lignes) {
    const tableau = parCommande.get(l.commandeId) ?? [];
    tableau.push({ id: l.id, nom: l.nom, prix: l.prix, quantite: l.quantite });
    parCommande.set(l.commandeId, tableau);
  }

  return liste.map((c) => ({
    id: c.id,
    numero: c.numero,
    tableNumero: c.tableNumero,
    aEmporter: c.aEmporter,
    repere: c.repere,
    nomClient: c.nomClient,
    recueParClient: c.recueLe !== null,
    statut: c.statut,
    modePaiement: c.modePaiement,
    statutPaiement: c.statutPaiement,
    total: c.total,
    note: c.note,
    referencePaiement: c.referencePaiement,
    estSimulee: c.estSimulee,
    ...(noms
      ? {
          preparePar: c.preparePar ? (noms.get(c.preparePar) ?? null) : null,
          serviPar: c.serviPar ? (noms.get(c.serviPar) ?? null) : null,
        }
      : {}),
    creeLe: c.creeLe.toISOString(),
    misAJourLe: c.misAJourLe.toISOString(),
    lignes: parCommande.get(c.id) ?? [],
  }));
}

/** Commandes en cours + commandes servies depuis moins de 3 h (écran cuisine), la plus ancienne d'abord. */
export async function listerCommandesCuisine(restaurantId: number): Promise<CommandeDto[]> {
  const limite = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const liste = await db
    .select()
    .from(commandes)
    .where(
      and(
        eq(commandes.restaurantId, restaurantId),
        or(
          inArray(commandes.statut, ["nouvelle", "en_preparation", "prete"]),
          and(eq(commandes.statut, "servie"), gte(commandes.misAJourLe, limite)),
        ),
      ),
    )
    .orderBy(asc(commandes.creeLe));
  return attacherLignes(liste);
}

/** Une commande du restaurant (404 sinon). */
export async function chargerCommande(restaurantId: number, commandeId: number): Promise<Commande> {
  const [commande] = await db
    .select()
    .from(commandes)
    .where(and(eq(commandes.id, commandeId), eq(commandes.restaurantId, restaurantId)))
    .limit(1);
  if (!commande) throw new ErreurHttp(404, "Commande introuvable.");
  return commande;
}

/** Commande vue par le client : id + jeton (pas de session), optionnellement restreinte à un restaurant. */
export async function chargerCommandeClient(
  commandeId: number,
  token: string,
  restaurantId?: number,
): Promise<CommandeDto | null> {
  if (!Number.isInteger(commandeId) || commandeId <= 0 || !token) return null;
  const [commande] = await db
    .select()
    .from(commandes)
    .where(
      and(
        eq(commandes.id, commandeId),
        eq(commandes.clientToken, token),
        restaurantId === undefined ? undefined : eq(commandes.restaurantId, restaurantId),
      ),
    )
    .limit(1);
  if (!commande) return null;
  const [dto] = await attacherLignes([commande]);
  return dto ?? null;
}

/**
 * Change le statut d'une commande.
 *  - le RÔLE de l'acteur doit y être autorisé (la cuisine ne sert pas, le serveur ne prépare pas) ;
 *  - « payer d'abord » : impossible de lancer la préparation d'une commande non payée ;
 *  - protection contre deux actions simultanées : si quelqu'un d'autre vient de modifier
 *    la commande, l'action est refusée (409) au lieu d'écraser son travail.
 */
export async function changerStatutCommande(
  restaurantId: number,
  commandeId: number,
  statut: StatutCommande,
  role: RoleActeur,
  /** Compte qui fait le changement : enregistré comme « préparé par » ou « servi par ». */
  utilisateurId?: number,
): Promise<CommandeDto> {
  if (!roleAutoriseStatut(role, statut)) throw new ErreurHttp(403, messageRefusStatut(role, statut));

  const commande = await chargerCommande(restaurantId, commandeId);
  if (!transitionAutorisee(commande.statut, statut)) {
    throw new ErreurHttp(409, "Ce changement de statut n'est pas possible.");
  }
  const erreurPaiement = erreurAvantPreparation(commande, statut);
  if (erreurPaiement) throw new ErreurHttp(409, erreurPaiement);

  // Qui a fait quoi : celui qui lance la préparation (ou, à défaut, qui la déclare prête) puis celui qui sert.
  const acteur: { preparePar?: number; serviPar?: number } = {};
  if (utilisateurId) {
    if (statut === "en_preparation" || (statut === "prete" && !commande.preparePar)) acteur.preparePar = utilisateurId;
    if (statut === "servie") acteur.serviPar = utilisateurId;
  }

  const [maj] = await db
    .update(commandes)
    .set({ statut, ...acteur, misAJourLe: new Date() })
    .where(
      and(
        eq(commandes.id, commandeId),
        eq(commandes.restaurantId, restaurantId),
        eq(commandes.statut, commande.statut), // verrou optimiste
      ),
    )
    .returning();
  if (!maj) throw new ErreurHttp(409, "Cette commande vient d'être modifiée par quelqu'un d'autre. Actualisez.");
  const [dto] = await attacherLignes([maj]);
  return dto!;
}

/** Encaissement du cash : réservé au serveur (et au patron), jamais à la cuisine. */
export async function encaisserCash(restaurantId: number, commandeId: number, role: RoleActeur): Promise<CommandeDto> {
  if (!roleAutoriseEncaissement(role)) throw new ErreurHttp(403, MESSAGE_REFUS_ENCAISSEMENT);

  const commande = await chargerCommande(restaurantId, commandeId);
  if (!peutEncaisserCash(commande)) {
    throw new ErreurHttp(409, "Cette commande ne peut pas être encaissée en cash (déjà encaissée, annulée ou non payable en espèces).");
  }
  const [maj] = await db
    .update(commandes)
    .set({ statutPaiement: "cash_paye", misAJourLe: new Date() })
    .where(
      and(
        eq(commandes.id, commandeId),
        eq(commandes.restaurantId, restaurantId),
        eq(commandes.statutPaiement, "cash_a_payer"), // jamais deux encaissements
      ),
    )
    .returning();
  if (!maj) throw new ErreurHttp(409, "Cette commande vient déjà d'être encaissée.");
  const [dto] = await attacherLignes([maj]);
  return dto!;
}

/**
 * Le client confirme avoir reçu sa commande (jeton secret requis).
 * Possible uniquement quand le serveur a marqué la commande « servie ».
 * Idempotent : un double appui ne change rien.
 */
export async function confirmerReception(commandeId: number, token: string): Promise<CommandeDto> {
  if (!Number.isInteger(commandeId) || commandeId <= 0 || !token) throw new ErreurHttp(404, "Commande introuvable.");
  const [commande] = await db
    .select()
    .from(commandes)
    .where(and(eq(commandes.id, commandeId), eq(commandes.clientToken, token)))
    .limit(1);
  if (!commande) throw new ErreurHttp(404, "Commande introuvable.");
  if (commande.statut !== "servie") {
    throw new ErreurHttp(409, "Vous pourrez confirmer la réception dès que le serveur aura apporté votre commande.");
  }
  if (commande.recueLe) {
    const [dto] = await attacherLignes([commande]);
    return dto!;
  }
  const [maj] = await db
    .update(commandes)
    .set({ recueLe: new Date(), misAJourLe: new Date() })
    .where(eq(commandes.id, commandeId))
    .returning();
  const [dto] = await attacherLignes([maj!]);
  return dto!;
}

/** Le client bascule un Mobile Money échoué/en attente vers un paiement cash. */
export async function passerEnCash(commandeId: number, token: string): Promise<CommandeDto> {
  const [commande] = await db
    .select()
    .from(commandes)
    .where(and(eq(commandes.id, commandeId), eq(commandes.clientToken, token)))
    .limit(1);
  if (!commande) throw new ErreurHttp(404, "Commande introuvable.");
  if (commande.modePaiement !== "mobile_money" || commande.statutPaiement === "mm_paye") {
    throw new ErreurHttp(409, "Cette commande ne peut pas passer en cash.");
  }
  const [maj] = await db
    .update(commandes)
    .set({ modePaiement: "cash", statutPaiement: "cash_a_payer", misAJourLe: new Date() })
    .where(eq(commandes.id, commandeId))
    .returning();
  const [dto] = await attacherLignes([maj!]);
  return dto!;
}

/* --------------------- Recherche (espace administration) --------------------- */

export type FiltresCommandes = {
  debut: Date;
  fin: Date;
  statut?: StatutCommande;
  mode?: ModePaiement;
  /** « reelles » exclut les commandes de démonstration, « demo » ne garde qu'elles. */
  type: "toutes" | "reelles" | "demo";
  table?: number;
  /** Numéro de commande, nom de plat ou remarque du client. */
  q?: string;
  page: number;
  parPage: number;
};

export type ResultatRecherche = {
  commandes: CommandeDto[];
  total: number;
  chiffreAffaires: number;
  pageSuivante: boolean;
};

export async function rechercherCommandes(restaurantId: number, f: FiltresCommandes): Promise<ResultatRecherche> {
  const motif = f.q?.trim() ? `%${f.q.trim().replace(/[\\%_]/g, "\\$&")}%` : null;

  const conditions = and(
    eq(commandes.restaurantId, restaurantId),
    gte(commandes.creeLe, f.debut),
    lt(commandes.creeLe, f.fin),
    f.statut ? eq(commandes.statut, f.statut) : undefined,
    f.mode ? eq(commandes.modePaiement, f.mode) : undefined,
    f.table ? eq(commandes.tableNumero, f.table) : undefined,
    f.type === "reelles" ? eq(commandes.estSimulee, false) : f.type === "demo" ? eq(commandes.estSimulee, true) : undefined,
    motif
      ? or(
          ilike(commandes.numero, motif),
          ilike(commandes.note, motif),
          sql`exists (select 1 from ${lignesCommande} l where l.commande_id = ${commandes.id} and l.nom ilike ${motif})`,
        )
      : undefined,
  );

  const [agregat] = await db
    .select({
      total: sql<number>`count(*)::int`,
      chiffreAffaires: sql<number>`coalesce(sum(case when ${commandes.statut} <> 'annulee' then ${commandes.total} else 0 end), 0)::int`,
    })
    .from(commandes)
    .where(conditions);

  const liste = await db
    .select()
    .from(commandes)
    .where(conditions)
    .orderBy(desc(commandes.creeLe), desc(commandes.id))
    .limit(f.parPage + 1)
    .offset((f.page - 1) * f.parPage);

  return {
    commandes: await attacherLignes(liste.slice(0, f.parPage), true),
    total: agregat?.total ?? 0,
    chiffreAffaires: agregat?.chiffreAffaires ?? 0,
    pageSuivante: liste.length > f.parPage,
  };
}

/** Dernières commandes (tableau de bord). */
export async function dernieresCommandes(restaurantId: number, limite: number, inclureDemo: boolean): Promise<CommandeDto[]> {
  const liste = await db
    .select()
    .from(commandes)
    .where(and(eq(commandes.restaurantId, restaurantId), inclureDemo ? undefined : eq(commandes.estSimulee, false)))
    .orderBy(desc(commandes.creeLe), desc(commandes.id))
    .limit(limite);
  return attacherLignes(liste);
}
