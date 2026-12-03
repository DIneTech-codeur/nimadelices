import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Les photos téléversées (redimensionnées côté navigateur, ~100 Ko) passent par une action serveur.
    serverActions: { bodySizeLimit: "2mb" },
  },

  async headers() {
    return [
      {
        // Photos du menu : cache d'un jour (réseau faible = chargements rapides)
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        // Service Worker : toujours frais, et autorisé à couvrir tout le site
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/manifest.json",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
        ],
      },
      {
        // Icônes PWA : cache long
        source: "/icons/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },

  /**
   * Anciennes adresses → nouvelles adresses.
   * Les QR codes déjà imprimés avec /r/… continuent donc de fonctionner.
   */
  async redirects() {
    return [
      { source: "/emporter/:slug/table/:numero", destination: "/emporter/:slug", permanent: false },
      { source: "/r/:slug/t/:numero", destination: "/restaurant/:slug/table/:numero", permanent: false },
      { source: "/r/:slug/commande/:id", destination: "/restaurant/:slug/commande/:id", permanent: false },
      { source: "/r/:slug/paiement/:id", destination: "/restaurant/:slug/paiement/:id", permanent: false },
      { source: "/cuisine/:slug", destination: "/cuisine?r=:slug", permanent: false },
      { source: "/patron/:slug", destination: "/admin", permanent: false },
      { source: "/patron/:slug/login", destination: "/admin/login?r=:slug", permanent: false },
      { source: "/patron/:slug/menu", destination: "/admin/menu", permanent: false },
      { source: "/patron/:slug/tables", destination: "/admin/tables", permanent: false },
      { source: "/patron/:slug/historique", destination: "/admin/commandes", permanent: false },
      { source: "/patron/:slug/acces", destination: "/admin/parametres", permanent: false },
      { source: "/patron/:slug/qr/imprimer", destination: "/admin/imprimer-qr", permanent: false },
    ];
  },
};

export default nextConfig;
