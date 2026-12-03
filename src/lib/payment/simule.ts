/**
 * Fournisseur SIMULÉ pour la démonstration : AUCUN argent réel n'est débité.
 *
 * Le client est envoyé vers une page interne qui propose « Simuler un paiement
 * réussi / échoué ». Cette page appelle le webhook `/api/paiement/webhook/simule`
 * exactement comme le ferait un vrai fournisseur.
 *
 * Sécurité : la route webhook n'accepte ce fournisseur que s'il est le
 * fournisseur ACTIF (`PAYMENT_PROVIDER=simule`). En production avec FedaPay,
 * l'endpoint `/simule` répond 404 : impossible de marquer une commande payée
 * avec le jeton du client.
 */
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { commandes, paiements } from "@/db/schema";
import type { PaymentProvider } from "./types";

export const fournisseurSimule: PaymentProvider = {
  id: "simule",
  nom: "Mobile Money (simulation)",

  async creerPaiement(demande) {
    const reference = `SIM-${demande.numeroCommande}-${randomUUID().slice(0, 8).toUpperCase()}`;
    return { reference, urlPaiement: demande.urlSimulation };
  },

  async verifierWebhook(requete) {
    // Garde-fou : la simulation n'est possible que si elle est le fournisseur actif.
    if ((process.env.PAYMENT_PROVIDER ?? "simule") !== "simule") {
      console.warn("[paiement] webhook simulé refusé : un fournisseur réel est configuré.");
      return null;
    }

    const corps = (await requete.json().catch(() => null)) as
      | { reference?: string; resultat?: string; token?: string }
      | null;
    if (!corps?.reference || !corps.token) return null;
    if (corps.resultat !== "reussi" && corps.resultat !== "echoue") return null;

    const [paiement] = await db.select().from(paiements).where(eq(paiements.reference, corps.reference)).limit(1);
    if (!paiement || paiement.fournisseur !== "simule") return null;
    const [commande] = await db.select().from(commandes).where(eq(commandes.id, paiement.commandeId)).limit(1);
    if (!commande || commande.clientToken !== corps.token) return null;

    return {
      reference: corps.reference,
      statut: corps.resultat === "reussi" ? "paye" : "echoue",
      montant: paiement.montant,
      donnees: { simulation: true, resultat: corps.resultat, recuLe: new Date().toISOString() },
    };
  },
};
