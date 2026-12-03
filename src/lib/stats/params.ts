/** Lecture des paramètres d'URL des pages de statistiques (période, démonstration). */
import { calculerPeriode, estFiltrePeriode, type FiltrePeriode, type Periode } from "./agregation";

export type ParamsStats = { periode?: string; du?: string; au?: string; demo?: string };

export function lireParamsStats(params: ParamsStats, demoActive: boolean): { periode: Periode; inclureDemo: boolean } {
  const filtre: FiltrePeriode = estFiltrePeriode(params.periode) ? params.periode : "aujourdhui";
  return {
    periode: calculerPeriode(filtre, new Date(), params.du, params.au),
    // Par défaut, les commandes de démonstration ne comptent que pendant la démonstration.
    inclureDemo: params.demo === "1" ? true : params.demo === "0" ? false : demoActive,
  };
}

/** Construit une URL de statistiques en conservant les options choisies. */
export function lienStats(
  base: string,
  options: { periode: FiltrePeriode; du?: string; au?: string; demo?: boolean | null },
): string {
  const q = new URLSearchParams();
  q.set("periode", options.periode);
  if (options.periode === "perso" && options.du && options.au) {
    q.set("du", options.du);
    q.set("au", options.au);
  }
  if (options.demo !== null && options.demo !== undefined) q.set("demo", options.demo ? "1" : "0");
  return `${base}?${q.toString()}`;
}
