/** Libellés communs des commandes (sur place / à distance). */
import type { CommandeDto } from "@/lib/types";

/** « TABLE 4 » sur place, « À EMPORTER · #012 » pour une commande à distance. */
export function libelleTable(commande: Pick<CommandeDto, "aEmporter" | "tableNumero" | "numero">): string {
  return commande.aEmporter ? `À EMPORTER #${commande.numero}` : `TABLE ${commande.tableNumero}`;
}

/** Version courte pour les listes. */
export function libelleTableCourt(commande: Pick<CommandeDto, "aEmporter" | "tableNumero" | "numero">): string {
  return commande.aEmporter ? `À emporter #${commande.numero}` : `Table ${commande.tableNumero}`;
}

/** Où le client récupère-t-il sa commande ? */
export function libelleRetrait(commande: Pick<CommandeDto, "aEmporter" | "tableNumero">): string {
  return commande.aEmporter ? "Retrait au comptoir" : `Table ${commande.tableNumero}`;
}

/** Un canal ne doit jamais être confondu avec l'autre. */
export function libelleCanal(commande: Pick<CommandeDto, "aEmporter">): string {
  return commande.aEmporter ? "Commande à distance" : "Commande sur place";
}
