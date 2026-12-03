/**
 * Fournisseur FedaPay (MTN MoMo, Moov Money au Bénin) - prêt à activer.
 *
 * Variables d'environnement :
 *   PAYMENT_PROVIDER=fedapay
 *   FEDAPAY_SECRET_KEY=sk_sandbox_xxx  (ou sk_live_xxx)
 *   FEDAPAY_ENV=sandbox | live
 *   FEDAPAY_WEBHOOK_SECRET=wh_xxx     (secret du webhook, tableau de bord FedaPay)
 *
 * Flux : POST /v1/transactions → POST /v1/transactions/{id}/token → redirection
 * du client vers `token.url`. FedaPay appelle ensuite notre webhook
 * `/api/paiement/webhook/fedapay` (événement transaction.approved / declined / canceled).
 *
 * État : intégration écrite et vérifiable, NON testée contre l'API réelle
 * (aucune clé disponible dans cet environnement). Voir README §13.
 */
import { createHmac, timingSafeEqual } from "crypto";
import type { PaymentProvider, StatutWebhook } from "./types";

/** Fenêtre d'acceptation d'un webhook signé (protection contre le rejeu). */
export const TOLERANCE_WEBHOOK_SECONDES = 300;

function baseApi(): string {
  return process.env.FEDAPAY_ENV === "live" ? "https://api.fedapay.com/v1" : "https://sandbox-api.fedapay.com/v1";
}

function entetes(): HeadersInit {
  const cle = process.env.FEDAPAY_SECRET_KEY;
  if (!cle) throw new Error("FEDAPAY_SECRET_KEY manquant : impossible de créer un paiement FedaPay.");
  return { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" };
}

/**
 * Horodatage du webhook encore acceptable ?
 * Accepte un timestamp en secondes ou en millisecondes.
 */
export function horodatageAcceptable(t: string | undefined, maintenantMs: number = Date.now()): boolean {
  if (!t) return false;
  const valeur = Number(t);
  if (!Number.isFinite(valeur) || valeur <= 0) return false;
  const secondes = valeur > 1e12 ? Math.floor(valeur / 1000) : valeur;
  return Math.abs(maintenantMs / 1000 - secondes) <= TOLERANCE_WEBHOOK_SECONDES;
}

/** Vérifie l'en-tête `X-FEDAPAY-SIGNATURE` (format « t=timestamp,s=signature »). */
export function signatureValide(
  corpsBrut: string,
  enTete: string | null,
  secretWebhook: string,
  maintenantMs: number = Date.now(),
): boolean {
  if (!enTete) return false;
  const parties = Object.fromEntries(
    enTete
      .split(",")
      .map((p) => p.trim().split("=") as [string, string])
      .filter((paire) => paire.length === 2),
  );
  const t = parties.t;
  const s = parties.s;
  if (!t || !s) return false;
  if (!horodatageAcceptable(t, maintenantMs)) return false;

  const attendu = createHmac("sha256", secretWebhook).update(`${t}.${corpsBrut}`).digest("hex");
  const a = Buffer.from(attendu);
  const b = Buffer.from(s.trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

export const fournisseurFedaPay: PaymentProvider = {
  id: "fedapay",
  nom: "FedaPay (MTN MoMo / Moov Money)",

  async creerPaiement(demande) {
    // 1. Création de la transaction (montant entier en XOF)
    if (!Number.isInteger(demande.montant) || demande.montant <= 0) {
      throw new Error("FedaPay : montant invalide.");
    }
    const creation = await fetch(`${baseApi()}/transactions`, {
      method: "POST",
      headers: entetes(),
      body: JSON.stringify({
        description: demande.description,
        amount: demande.montant,
        currency: { iso: "XOF" },
        callback_url: demande.urlRetour,
        custom_metadata: { commande_id: demande.commandeId, numero: demande.numeroCommande },
      }),
    });
    if (!creation.ok) throw new Error(`FedaPay : création de transaction refusée (${creation.status}).`);
    const corps = (await creation.json().catch(() => null)) as { "v1/transaction"?: { id?: number } } | null;
    const transactionId = corps?.["v1/transaction"]?.id;
    if (!transactionId) throw new Error("FedaPay : réponse de création invalide (aucun identifiant de transaction).");

    // 2. Génération du lien de paiement
    const jeton = await fetch(`${baseApi()}/transactions/${transactionId}/token`, {
      method: "POST",
      headers: entetes(),
    });
    if (!jeton.ok) throw new Error(`FedaPay : génération du lien refusée (${jeton.status}).`);
    const donneesJeton = (await jeton.json().catch(() => null)) as { url?: string } | null;
    if (!donneesJeton?.url) throw new Error("FedaPay : réponse sans URL de paiement.");

    return { reference: String(transactionId), urlPaiement: donneesJeton.url };
  },

  async verifierWebhook(requete) {
    const secretWebhook = process.env.FEDAPAY_WEBHOOK_SECRET;
    if (!secretWebhook) {
      console.error("[fedapay] FEDAPAY_WEBHOOK_SECRET absent : webhook ignoré.");
      return null;
    }

    const corpsBrut = await requete.text();
    if (!signatureValide(corpsBrut, requete.headers.get("x-fedapay-signature"), secretWebhook)) {
      console.warn("[fedapay] signature de webhook invalide ou expirée : événement ignoré.");
      return null;
    }

    let evenement: { name?: string; entity?: { id?: number; status?: string; amount?: number; currency?: { iso?: string } } };
    try {
      evenement = JSON.parse(corpsBrut);
    } catch {
      return null;
    }
    if (!evenement?.name || !evenement.entity?.id) return null;

    const correspondance: Record<string, StatutWebhook> = {
      "transaction.approved": "paye",
      "transaction.declined": "echoue",
      "transaction.canceled": "echoue",
      "transaction.pending": "en_attente",
    };
    const statut = correspondance[evenement.name];
    if (!statut) return null;

    // Devise : la plateforme encaisse en XOF exclusivement.
    if (evenement.entity.currency?.iso && evenement.entity.currency.iso !== "XOF") {
      console.warn("[fedapay] devise inattendue dans le webhook : événement ignoré.");
      return null;
    }

    const montant = typeof evenement.entity.amount === "number" ? evenement.entity.amount : undefined;
    return { reference: String(evenement.entity.id), statut, montant, donnees: evenement };
  },
};
