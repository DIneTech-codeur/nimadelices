/**
 * Règles pures de confirmation de paiement (testables sans base de données).
 */

import { estPayee, type ModePaiement, type StatutPaiement } from "@/lib/commandes/statuts";
import type { StatutWebhook } from "@/lib/payment/types";

/**
 * Statut de paiement à appliquer après un webhook vérifié.
 * Renvoie null lorsqu'aucune modification ne doit avoir lieu (idempotence).
 */
export function statutApresConfirmation(
  commande: { statutPaiement: StatutPaiement; modePaiement: ModePaiement },
  statut: StatutWebhook,
): StatutPaiement | null {
  if (commande.modePaiement !== "mobile_money") return null;
  if (estPayee(commande.statutPaiement)) return null; // jamais de retour en arrière
  if (statut === "paye") return "mm_paye";
  if (statut === "echoue") return "echoue";
  return "mm_en_attente";
}

/** Le montant annoncé par le fournisseur correspond-il au montant attendu ? */
export function montantConforme(montantAnnonce: number | undefined, montantAttendu: number): boolean {
  if (montantAnnonce === undefined) return true; // fournisseur qui ne transmet pas le montant
  return Number.isInteger(montantAnnonce) && montantAnnonce === montantAttendu;
}
