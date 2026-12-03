/**
 * Construction des lignes de commande et calcul du total - logique pure.
 *
 * Règle d'or : le client n'envoie JAMAIS de prix. Il envoie des identifiants de
 * plats et des quantités ; le serveur relit les plats en base (filtrés par
 * restaurant) et fige nom + prix au moment de la commande.
 */

export type LigneDemandee = { platId: number; quantite: number };

export type PlatPourCommande = {
  id: number;
  restaurantId: number;
  nom: string;
  prix: number;
  disponible: boolean;
};

export type LigneFigee = { platId: number; nom: string; prix: number; quantite: number };

export type CodeErreurCommande =
  | "PANIER_VIDE"
  | "QUANTITE_INVALIDE"
  | "PLAT_INCONNU"
  | "PLAT_INDISPONIBLE";

export class ErreurCommande extends Error {
  constructor(
    public readonly code: CodeErreurCommande,
    message: string,
  ) {
    super(message);
    this.name = "ErreurCommande";
  }
}

export const QUANTITE_MAX = 50;

/** Fusionne les doublons (même plat envoyé deux fois) en additionnant les quantités. */
export function fusionnerLignes(lignes: LigneDemandee[]): LigneDemandee[] {
  const parPlat = new Map<number, number>();
  for (const ligne of lignes) {
    parPlat.set(ligne.platId, (parPlat.get(ligne.platId) ?? 0) + ligne.quantite);
  }
  return [...parPlat.entries()].map(([platId, quantite]) => ({ platId, quantite }));
}

/**
 * Transforme les lignes demandées en lignes figées, à partir des plats lus en base.
 * Lance une ErreurCommande si un plat n'existe pas, appartient à un autre
 * restaurant, est indisponible, ou si une quantité est invalide.
 */
export function construireLignes(
  demandees: LigneDemandee[],
  platsEnBase: PlatPourCommande[],
  restaurantId: number,
): LigneFigee[] {
  if (demandees.length === 0) {
    throw new ErreurCommande("PANIER_VIDE", "Votre panier est vide.");
  }

  // Isolation : on ignore tout plat qui n'appartient pas au restaurant courant.
  const parId = new Map(platsEnBase.filter((p) => p.restaurantId === restaurantId).map((p) => [p.id, p]));

  return fusionnerLignes(demandees).map((ligne) => {
    if (!Number.isInteger(ligne.quantite) || ligne.quantite < 1 || ligne.quantite > QUANTITE_MAX) {
      throw new ErreurCommande("QUANTITE_INVALIDE", "Une quantité est invalide.");
    }
    const plat = parId.get(ligne.platId);
    if (!plat) {
      throw new ErreurCommande("PLAT_INCONNU", "Un plat du panier n'existe plus. Actualisez le menu.");
    }
    if (!plat.disponible) {
      throw new ErreurCommande("PLAT_INDISPONIBLE", `« ${plat.nom} » n'est plus disponible.`);
    }
    return { platId: plat.id, nom: plat.nom, prix: plat.prix, quantite: ligne.quantite };
  });
}

/** Total en FCFA (entier). */
export function calculerTotal(lignes: { prix: number; quantite: number }[]): number {
  return lignes.reduce((somme, l) => somme + l.prix * l.quantite, 0);
}

/** « 7 » → « 007 ». */
export function formaterNumero(n: number): string {
  return String(n).padStart(3, "0");
}
