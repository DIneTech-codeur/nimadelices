/** État d'une table déduit des commandes en cours (logique pure, testée). */
import type { StatutCommande } from "@/lib/commandes/statuts";

export type EtatTable = "libre" | "en_cours" | "a_servir";

export const LIBELLES_ETAT_TABLE: Record<EtatTable, string> = {
  libre: "Libre",
  en_cours: "Commande en cours",
  a_servir: "À servir",
};

export type CommandeActive = { tableNumero: number; statut: StatutCommande };

/**
 * « À servir » dès qu'une commande de la table est prête,
 * « Commande en cours » si elle est reçue ou en préparation, sinon « Libre ».
 */
export function etatDesTables(numeros: number[], commandesActives: CommandeActive[]): Map<number, { etat: EtatTable; nb: number }> {
  const resultat = new Map<number, { etat: EtatTable; nb: number }>();
  for (const numero of numeros) {
    const deLaTable = commandesActives.filter(
      (c) => c.tableNumero === numero && (c.statut === "nouvelle" || c.statut === "en_preparation" || c.statut === "prete"),
    );
    const etat: EtatTable = deLaTable.some((c) => c.statut === "prete")
      ? "a_servir"
      : deLaTable.length > 0
        ? "en_cours"
        : "libre";
    resultat.set(numero, { etat, nb: deLaTable.length });
  }
  return resultat;
}
