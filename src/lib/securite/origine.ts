/**
 * Contrôles d'origine (protection CSRF) pour les routes sensibles.
 * Fonctions pures : testées unitairement.
 */

/** Même origine que l'hôte de la requête ? */
export function memeOrigine(origine: string | null | undefined, host: string | null | undefined): boolean {
  if (!origine || !host) return false;
  try {
    const url = new URL(origine);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    return url.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

/**
 * Requête provenant de notre propre interface ?
 *  - `Sec-Fetch-Site` doit valoir same-origin (ou être absent pour les vieux navigateurs) ;
 *  - si `Origin` est présent, il doit correspondre à l'hôte ;
 *  - sans `Origin`, on exige l'en-tête d'action explicite `X-DineTech-Action`
 *    (impossible à envoyer depuis un site tiers sans pré-vérification CORS).
 */
export function requeteMemeOrigine(requete: Request): boolean {
  const site = requete.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;

  const origine = requete.headers.get("origin");
  const host = requete.headers.get("host");
  if (origine) return memeOrigine(origine, host);

  return requete.headers.get("x-dinetech-action") !== null;
}
