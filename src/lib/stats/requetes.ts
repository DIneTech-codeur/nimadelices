/** Lecture des statistiques en base pour une période donnée (toujours filtrée par restaurant). */
import { and, desc, eq, gte, lt, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { commandes, lignesCommande } from "@/db/schema";
import { agregerVentes, resumer, type Periode, type Resume, type Seau } from "./agregation";

export type TopPlat = { nom: string; quantite: number; montant: number };

export type Statistiques = {
  resume: Resume;
  ventes: Seau[];
  topPlats: TopPlat[];
};

export async function chargerStatistiques(
  restaurantId: number,
  periode: Periode,
  inclureDemo: boolean,
  limitePlats = 5,
): Promise<Statistiques> {
  const filtreCommun = and(
    eq(commandes.restaurantId, restaurantId),
    gte(commandes.creeLe, periode.debut),
    lt(commandes.creeLe, periode.fin),
    inclureDemo ? undefined : eq(commandes.estSimulee, false),
  );

  const liste = await db
    .select({
      creeLe: commandes.creeLe,
      total: commandes.total,
      statut: commandes.statut,
      modePaiement: commandes.modePaiement,
      statutPaiement: commandes.statutPaiement,
      estSimulee: commandes.estSimulee,
    })
    .from(commandes)
    .where(filtreCommun);

  const topPlats = await db
    .select({
      nom: lignesCommande.nom,
      quantite: sql<number>`sum(${lignesCommande.quantite})::int`,
      montant: sql<number>`sum(${lignesCommande.quantite} * ${lignesCommande.prix})::int`,
    })
    .from(lignesCommande)
    .innerJoin(commandes, eq(lignesCommande.commandeId, commandes.id))
    .where(and(filtreCommun, ne(commandes.statut, "annulee")))
    .groupBy(lignesCommande.nom)
    .orderBy(desc(sql`sum(${lignesCommande.quantite})`), lignesCommande.nom)
    .limit(limitePlats);

  return { resume: resumer(liste), ventes: agregerVentes(liste, periode), topPlats };
}
