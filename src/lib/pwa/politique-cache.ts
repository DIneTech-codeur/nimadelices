/**
 * Politique de cache du Service Worker - source de vérité unique (testée).
 *
 * Aucune donnée sensible ne doit jamais être mise en cache :
 *  - API (commandes, paiements, statistiques, administration) ;
 *  - pages protégées (/admin, /cuisine, /serveur) ;
 *  - pages client (/restaurant/…) qui contiennent un jeton de suivi.
 *
 * Seuls les fichiers statiques (CSS, JS, icônes, photos, manifeste) et la page
 * hors-connexion sont mis en cache.
 */

export type DecisionCache = "cache-puis-reseau" | "reseau-seul" | "jamais";

const PREFIXES_STATIQUES = ["/_next/static/", "/icons/", "/images/"];
const FICHIERS_STATIQUES = ["/manifest.json", "/favicon.ico"];
const PREFIXES_PRIVES = ["/api/", "/admin", "/cuisine", "/serveur", "/restaurant/"];

/** Chemin dont la réponse peut contenir des données privées ou sensibles. */
export function cheminPrive(chemin: string): boolean {
  return PREFIXES_PRIVES.some((prefixe) => chemin === prefixe.replace(/\/$/, "") || chemin.startsWith(prefixe));
}

export function politiqueCache(chemin: string, methode: string): DecisionCache {
  // Toute requête non-GET (commandes, actions, paiements) : réseau uniquement.
  if (methode.toUpperCase() !== "GET") return "jamais";

  // Service worker lui-même et API : jamais de cache.
  if (chemin === "/sw.js" || chemin.startsWith("/api/")) return "jamais";

  // Espaces protégés et espace client : jamais servis depuis un cache (déconnexion, jetons).
  if (cheminPrive(chemin)) return "jamais";

  // Ressources statiques : cache-first.
  if (PREFIXES_STATIQUES.some((prefixe) => chemin.startsWith(prefixe))) return "cache-puis-reseau";
  if (FICHIERS_STATIQUES.includes(chemin)) return "cache-puis-reseau";

  // Pages publiques (accueil, hors-connexion) : réseau d'abord, repli hors-connexion.
  return "reseau-seul";
}
