/**
 * Service Worker Nima Délices - version 3 (politique de cache restrictive).
 *
 * RÈGLE D'OR : aucune donnée privée n'est mise en cache.
 *  - jamais d'API (commandes, paiements, administration, statistiques) ;
 *  - jamais de page protégée (/admin, /cuisine, /serveur) : après déconnexion,
 *    une page protégée ne doit jamais réapparaître depuis un cache ;
 *  - jamais de page client (/restaurant/…) : elle contient un jeton de suivi.
 *
 * Sont mis en cache uniquement : CSS/JS statiques, icônes, photos du menu,
 * manifeste, favicon, et la page /hors-connexion.
 *
 * La logique de décision est la même que src/lib/pwa/politique-cache.ts
 * (testée unitairement) - toute modification doit être répercutée dans les deux.
 */

const VERSION = "nima-v1";
const CACHE_STATIQUE = `${VERSION}-statique`;
const CACHE_HORS_LIGNE = `${VERSION}-hors-ligne`;
const PAGE_HORS_LIGNE = "/hors-connexion";

const STATIQUES_PRECACHEES = [
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/manifest.json",
  PAGE_HORS_LIGNE,
];

const PREFIXES_STATIQUES = ["/_next/static/", "/icons/", "/images/"];
const FICHIERS_STATIQUES = ["/manifest.json", "/favicon.ico"];
const PREFIXES_PRIVES = ["/api/", "/admin", "/cuisine", "/serveur", "/restaurant/"];

function estPrive(chemin) {
  return PREFIXES_PRIVES.some((prefixe) => chemin === prefixe.replace(/\/$/, "") || chemin.startsWith(prefixe));
}

self.addEventListener("install", (evenement) => {
  evenement.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_STATIQUE);
      // Mise en cache individuelle : une ressource manquante ne bloque pas l'installation.
      await Promise.all(
        STATIQUES_PRECACHEES.map((url) => cache.add(new Request(url, { cache: "reload" })).catch(() => undefined)),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    (async () => {
      // Purge de toutes les anciennes versions (y compris l'ancien cache de pages).
      const cles = await caches.keys();
      await Promise.all(cles.filter((cle) => !cle.startsWith(VERSION)).map((cle) => caches.delete(cle)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (evenement) => {
  const requete = evenement.request;
  if (requete.method !== "GET") return; // POST/PATCH : réseau uniquement, jamais de cache

  const url = new URL(requete.url);
  if (url.origin !== self.location.origin) return; // ressources tierces : non interceptées

  const chemin = url.pathname;

  // 1. API, espaces protégés et espace client : réseau uniquement, aucune mise en cache.
  if (chemin === "/sw.js" || chemin.startsWith("/api/") || estPrive(chemin)) return;

  // 2. Ressources statiques : cache d'abord, réseau ensuite.
  const statique = PREFIXES_STATIQUES.some((prefixe) => chemin.startsWith(prefixe)) || FICHIERS_STATIQUES.includes(chemin);
  if (statique) {
    evenement.respondWith(
      caches.match(requete).then(
        (enCache) =>
          enCache ||
          fetch(requete).then((reponse) => {
            if (reponse.ok) {
              const copie = reponse.clone();
              caches.open(CACHE_STATIQUE).then((cache) => cache.put(requete, copie)).catch(() => undefined);
            }
            return reponse;
          }),
      ),
    );
    return;
  }

  // 3. Navigations et pages publiques : réseau d'abord, page hors-connexion en repli.
  //    Aucune page n'est stockée : on ne peut donc jamais afficher une commande périmée.
  evenement.respondWith(
    fetch(requete).catch(async () => {
      const cache = await caches.open(CACHE_STATIQUE);
      const page = await cache.match(PAGE_HORS_LIGNE);
      return (
        page ||
        new Response("Vous êtes hors connexion. Aucune commande n'a été envoyée.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        })
      );
    }),
  );
});
