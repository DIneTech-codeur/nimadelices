import type { ModePaiement, StatutCommande, StatutPaiement } from "./commandes/statuts";

/** Formes de données échangées entre le serveur et les composants clients. */

export type LigneDto = { id: number; nom: string; prix: number; quantite: number };

export type CommandeDto = {
  id: number;
  numero: string;
  tableNumero: number;
  /** Commande passée à distance (à emporter) : aucune table, paiement en ligne obligatoire. */
  aEmporter: boolean;
  /** Repère de table (A, B, C…) : distingue plusieurs clients à la même table. */
  repere: string | null;
  /** Prénom ou repère libre donné par le client (facultatif). */
  nomClient: string | null;
  statut: StatutCommande;
  modePaiement: ModePaiement;
  statutPaiement: StatutPaiement;
  total: number;
  note: string | null;
  referencePaiement: string | null;
  /** Commande générée par le simulateur de démonstration. */
  estSimulee: boolean;
  /** Le client a confirmé avoir reçu sa commande. */
  recueParClient: boolean;
  /** Membre de l'équipe qui a préparé / servi : renseigné uniquement pour le personnel, jamais pour le client. */
  preparePar?: string | null;
  serviPar?: string | null;
  /** Dates ISO (sérialisables en JSON). */
  creeLe: string;
  misAJourLe: string;
  lignes: LigneDto[];
};

/**
 * Ce que voit le client : sa commande en cours, ou, une fois son suivi clos,
 * uniquement de quoi afficher la page de remerciement (aucune donnée de commande).
 */
export type SuiviClientDto =
  | { clos: false; commande: CommandeDto }
  | {
      clos: true;
      id: number;
      numero: string;
      tableNumero: number;
      raison: "recue" | "expiree" | "annulee";
    };

export type PlatClient = {
  id: number;
  nom: string;
  description: string | null;
  prix: number;
  emoji: string | null;
  /** URL d'image prête à afficher (chemin local, URL externe ou /api/images/…). */
  image: string | null;
  disponible: boolean;
};

export type CategorieClient = { id: number; nom: string; plats: PlatClient[] };
