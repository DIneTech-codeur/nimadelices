/**
 * POST /api/paiement/webhook/[provider]
 * Point d'entrée des confirmations de paiement (FedaPay, KKiaPay, simulation…).
 *
 * Règle : un webhook ne peut confirmer un paiement que s'il provient d'un
 * fournisseur ACTIF et si sa signature est valide. Le fournisseur simulé est
 * donc inutilisable dès que PAYMENT_PROVIDER désigne un vrai prestataire :
 * personne ne peut marquer une commande « payée » avec le jeton du client.
 *
 * Le retour du client sur la page de succès ne confirme JAMAIS un paiement :
 * seul cet événement authentifié met à jour le statut.
 *
 * À déclarer chez le fournisseur : https://VOTRE-DOMAINE/api/paiement/webhook/fedapay
 */
import { getPaymentProvider, getPaymentProviderParId } from "@/lib/payment";
import { confirmerPaiement } from "@/lib/paiements/confirmer";

export const dynamic = "force-dynamic";

export async function POST(requete: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;

  // Seul le fournisseur actif peut confirmer des paiements.
  if (getPaymentProvider().id !== provider) {
    return Response.json({ ok: false, message: "Fournisseur inactif." }, { status: 404 });
  }

  const fournisseur = getPaymentProviderParId(provider);
  if (!fournisseur) return Response.json({ ok: false, message: "Fournisseur inconnu." }, { status: 404 });

  try {
    const resultat = await fournisseur.verifierWebhook(requete);
    if (!resultat) return Response.json({ ok: false, message: "Webhook invalide ou signature incorrecte." }, { status: 400 });

    const maj = await confirmerPaiement(resultat.reference, resultat.statut, resultat.donnees, resultat.montant);
    if (!maj) return Response.json({ ok: false, message: "Référence inconnue." }, { status: 404 });

    return Response.json({ ok: true, commandeId: maj.commandeId, statutPaiement: maj.statutPaiement });
  } catch (erreur) {
    console.error("Webhook paiement :", erreur instanceof Error ? erreur.message : "erreur inconnue");
    return Response.json({ ok: false, message: "Erreur de traitement." }, { status: 500 });
  }
}
