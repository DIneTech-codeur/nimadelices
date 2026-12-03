/**
 * Limiteur de débit simple en mémoire (fenêtre glissante).
 *
 * Sur Vercel (serverless), la mémoire n'est pas partagée entre instances :
 * c'est donc une protection « au mieux » contre les rafales. La limite par
 * table, elle, est vérifiée en base de données (voir creerCommande) et reste
 * fiable quel que soit le nombre d'instances.
 */
export function creerLimiteur(store: Map<string, number[]> = new Map()) {
  return function autoriser(cle: string, max: number, fenetreMs: number, maintenant: number = Date.now()): boolean {
    if (store.size > 5000) store.clear(); // garde-fou mémoire
    const recents = (store.get(cle) ?? []).filter((t) => maintenant - t < fenetreMs);
    if (recents.length >= max) {
      store.set(cle, recents);
      return false;
    }
    recents.push(maintenant);
    store.set(cle, recents);
    return true;
  };
}

export const autoriserRequete = creerLimiteur();

/** Adresse IP « au mieux » derrière le proxy Vercel. */
export function ipDepuisRequete(requete: Request): string {
  const transmis = requete.headers.get("x-forwarded-for");
  if (transmis) return transmis.split(",")[0]!.trim();
  return requete.headers.get("x-real-ip") ?? "inconnue";
}
