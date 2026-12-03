"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Actualise la page serveur toutes les N secondes (polling : pas de WebSocket sur Vercel).
 * Ne fait rien quand l'onglet est caché, pour économiser le réseau.
 */
export function ActualisationAuto({ intervalleMs = 6000 }: { intervalleMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const minuterie = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalleMs);
    return () => clearInterval(minuterie);
  }, [router, intervalleMs]);
  return null;
}
