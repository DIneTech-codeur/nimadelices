"use client";

/**
 * Hook localStorage basé sur `useSyncExternalStore` :
 *  - pas de « setState dans un effet » (compatible compilateur React) ;
 *  - pas d'écart d'hydratation : côté serveur la valeur vaut `undefined`,
 *    puis le client lit le stockage juste après l'hydratation ;
 *  - synchronisation entre onglets via l'événement `storage`.
 *
 * ⚠️ `valeurDefaut` doit être une constante stable (définie hors du composant).
 */
import { useCallback, useMemo, useSyncExternalStore } from "react";

const ecouteurs = new Set<() => void>();

function notifier() {
  ecouteurs.forEach((f) => f());
}

function souscrire(rappel: () => void) {
  ecouteurs.add(rappel);
  window.addEventListener("storage", rappel);
  return () => {
    ecouteurs.delete(rappel);
    window.removeEventListener("storage", rappel);
  };
}

function lireBrut(cle: string): string | null {
  try {
    return window.localStorage.getItem(cle);
  } catch {
    return null;
  }
}

function analyser<T>(brut: string | null | undefined, valeurDefaut: T): T {
  if (!brut) return valeurDefaut;
  try {
    return JSON.parse(brut) as T;
  } catch {
    return valeurDefaut;
  }
}

export function useStockageLocal<T>(
  cle: string,
  valeurDefaut: T,
): [valeur: T, definir: (v: T | ((precedente: T) => T)) => void, pret: boolean] {
  const brut = useSyncExternalStore(
    souscrire,
    () => lireBrut(cle),
    () => undefined,
  );

  const valeur = useMemo(() => analyser(brut, valeurDefaut), [brut, valeurDefaut]);

  const definir = useCallback(
    (v: T | ((precedente: T) => T)) => {
      const actuelle = analyser(lireBrut(cle), valeurDefaut);
      const suivante = typeof v === "function" ? (v as (p: T) => T)(actuelle) : v;
      try {
        if (suivante === null || suivante === undefined) window.localStorage.removeItem(cle);
        else window.localStorage.setItem(cle, JSON.stringify(suivante));
      } catch {
        // Stockage indisponible (navigation privée pleine…) : on continue sans persister.
      }
      notifier();
    },
    [cle, valeurDefaut],
  );

  return [valeur, definir, brut !== undefined];
}
