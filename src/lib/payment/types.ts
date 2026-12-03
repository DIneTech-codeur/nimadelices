/**
 * Couche d'abstraction des paiements Mobile Money.
 * Pour brancher un vrai fournisseur (FedaPay, KKiaPay…), on implémente cette
 * interface et on l'enregistre dans `src/lib/payment/index.ts`.
 */

export type DemandePaiement = {
  commandeId: number;
  numeroCommande: string;
  /** Montant entier en FCFA. */
  montant: number;
  devise: string;
  description: string;
  /** Page de suivi vers laquelle le client revient après paiement. */
  urlRetour: string;
  /** Page de simulation interne (utilisée uniquement par le fournisseur simulé). */
  urlSimulation: string;
};

export type PaiementCree = {
  /** Référence unique côté fournisseur (id de transaction). */
  reference: string;
  /** Page de paiement vers laquelle rediriger le client. */
  urlPaiement: string;
};

export type StatutWebhook = "paye" | "echoue" | "en_attente";

export type ResultatWebhook = {
  reference: string;
  statut: StatutWebhook;
  /** Montant annoncé par le fournisseur (vérifié contre la commande si présent). */
  montant?: number;
  /** Charge utile brute, conservée pour audit. */
  donnees: unknown;
};

export interface PaymentProvider {
  readonly id: string;
  readonly nom: string;
  /** Crée la transaction chez le fournisseur et renvoie l'URL de paiement. */
  creerPaiement(demande: DemandePaiement): Promise<PaiementCree>;
  /**
   * Vérifie l'authenticité d'un webhook entrant et en extrait le résultat.
   * Renvoie null si la requête est invalide (signature incorrecte, etc.).
   */
  verifierWebhook(requete: Request): Promise<ResultatWebhook | null>;
}
