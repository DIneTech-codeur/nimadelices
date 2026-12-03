/**
 * Clôture du suivi côté client - fonction pure (testée).
 *
 * Le suivi d'un client se ferme :
 *  - dès qu'il appuie sur « J'ai bien reçu ma commande » ;
 *  - ou tout seul quelques minutes après « servie » (ou « annulée »), s'il est
 *    parti sans appuyer.
 * Une fois clos, plus AUCUNE donnée de la commande n'est renvoyée au client
 * (ni plats, ni montants, ni remarques) : seule la page de remerciement reste.
 * Cuisine, serveur et patron continuent, eux, de voir la commande terminée.
 */
import { minutesDepuis } from "@/lib/dates";
import type { CommandeDto, SuiviClientDto } from "@/lib/types";

/** Délai (minutes) après « servie » avant la clôture automatique du suivi. */
export const DELAI_CLOTURE_SUIVI_MIN = 5;

export function vueSuiviClient(
  commande: CommandeDto,
  maintenantMs: number,
  delaiMin: number = DELAI_CLOTURE_SUIVI_MIN,
): SuiviClientDto {
  const base = { id: commande.id, numero: commande.numero, tableNumero: commande.tableNumero };

  if (commande.recueParClient) return { clos: true, ...base, raison: "recue" };

  const terminee = commande.statut === "servie" || commande.statut === "annulee";
  if (terminee && minutesDepuis(commande.misAJourLe, maintenantMs) >= delaiMin) {
    return { clos: true, ...base, raison: commande.statut === "annulee" ? "annulee" : "expiree" };
  }
  return { clos: false, commande };
}
