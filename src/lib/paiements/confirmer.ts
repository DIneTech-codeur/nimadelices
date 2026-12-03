/**
 * Mise à jour du statut de paiement d'une commande après confirmation
 * (webhook authentifié). Point d'entrée unique, quel que soit le fournisseur.
 *
 * Garanties :
 *  - une commande déjà payée n'est jamais « dé-payée » (webhook reçu deux fois) ;
 *  - une commande en espèces n'est jamais modifiée par un webhook Mobile Money ;
 *  - le montant annoncé par le fournisseur doit correspondre au montant attendu ;
 *  - seul un webhook vérifié peut confirmer un paiement (jamais le retour du client).
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { commandes, paiements } from "@/db/schema";
import type { StatutPaiement } from "@/lib/commandes/statuts";
import type { StatutWebhook } from "@/lib/payment/types";
import { montantConforme, statutApresConfirmation } from "./regles";

export { montantConforme, statutApresConfirmation };

export async function confirmerPaiement(
  reference: string,
  statut: StatutWebhook,
  donnees: unknown,
  montantAnnonce?: number,
): Promise<{ commandeId: number; statutPaiement: StatutPaiement } | null> {
  const [paiement] = await db.select().from(paiements).where(eq(paiements.reference, reference)).limit(1);
  if (!paiement) return null;
  const [commande] = await db.select().from(commandes).where(eq(commandes.id, paiement.commandeId)).limit(1);
  if (!commande) return null;

  if (!montantConforme(montantAnnonce, paiement.montant)) {
    console.error(
      `[paiement] montant incohérent pour ${reference} : annoncé=${montantAnnonce} attendu=${paiement.montant} - paiement ignoré`,
    );
    return null;
  }

  await db
    .update(paiements)
    .set({ statut, donnees: donnees ?? null, misAJourLe: new Date() })
    .where(eq(paiements.id, paiement.id));

  const nouveau = statutApresConfirmation(commande, statut);
  if (nouveau === null) {
    return { commandeId: commande.id, statutPaiement: commande.statutPaiement };
  }

  await db
    .update(commandes)
    .set({ statutPaiement: nouveau, misAJourLe: new Date() })
    .where(eq(commandes.id, commande.id));

  return { commandeId: commande.id, statutPaiement: nouveau };
}
