import { fournisseurFedaPay } from "./fedapay";
import { fournisseurSimule } from "./simule";
import type { PaymentProvider } from "./types";

const FOURNISSEURS: Record<string, PaymentProvider> = {
  simule: fournisseurSimule,
  fedapay: fournisseurFedaPay,
  // kkiapay: fournisseurKkiapay, ← à ajouter (voir README)
};

/** Fournisseur actif, choisi par la variable d'environnement PAYMENT_PROVIDER. */
export function getPaymentProvider(): PaymentProvider {
  const id = process.env.PAYMENT_PROVIDER ?? "simule";
  return FOURNISSEURS[id] ?? fournisseurSimule;
}

/** Fournisseur par identifiant (pour router les webhooks). */
export function getPaymentProviderParId(id: string): PaymentProvider | null {
  return FOURNISSEURS[id] ?? null;
}

export function paiementEstSimule(): boolean {
  return getPaymentProvider().id === "simule";
}
