/**
 * Qui a le droit de faire quoi sur une commande - règles pures (testées).
 *
 * Répartition du travail en salle :
 *  - la CUISINE prépare : « en préparation », « prête » (et peut annuler) ;
 *    elle ne quitte jamais ses fourneaux : elle n'encaisse JAMAIS et ne sert pas ;
 *  - le SERVEUR encaisse le cash à la table et marque « servie » après avoir
 *    remis le plat au client ;
 *  - le PATRON a tous les droits (supervision, dépannage).
 */
import type { StatutCommande } from "./statuts";

export type RoleActeur = "patron" | "cuisine" | "serveur";

const STATUTS_PAR_ROLE: Record<RoleActeur, readonly StatutCommande[]> = {
  patron: ["en_preparation", "prete", "servie", "annulee"],
  cuisine: ["en_preparation", "prete", "annulee"],
  serveur: ["servie"],
};

export function roleAutoriseStatut(role: RoleActeur, statut: StatutCommande): boolean {
  return STATUTS_PAR_ROLE[role].includes(statut);
}

/** Seuls le serveur (et le patron) encaissent le cash : jamais la cuisine. */
export function roleAutoriseEncaissement(role: RoleActeur): boolean {
  return role === "serveur" || role === "patron";
}

/** Message affiché quand un rôle tente une action qui ne lui appartient pas. */
export function messageRefusStatut(role: RoleActeur, statut: StatutCommande): string {
  if (role === "cuisine" && statut === "servie") {
    return "Seul le serveur marque une commande comme servie : passez le plat au serveur.";
  }
  if (role === "serveur") {
    return "Le serveur peut uniquement marquer une commande comme servie ou encaisser le cash.";
  }
  return "Votre rôle ne permet pas ce changement de statut.";
}

export const MESSAGE_REFUS_ENCAISSEMENT = "Seul le serveur encaisse le paiement en espèces : la cuisine reste en cuisine.";
