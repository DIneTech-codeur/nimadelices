/** « 2 500 FCFA » - séparateur de milliers par espace insécable, sans décimales. */
export function formatFCFA(montant: number, devise = "FCFA"): string {
  const entier = Math.round(montant).toString();
  const groupe = entier.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0"); // espaces insécables : « 7 500 FCFA » ne se coupe jamais
  return `${groupe}\u00a0${devise}`;
}

/** Pluriel simple : « 1 plat », « 3 plats ». */
export function pluriel(nombre: number, singulier: string, plurielMot = `${singulier}s`): string {
  return `${nombre} ${nombre > 1 ? plurielMot : singulier}`;
}

/** « 12,5 k » pour les axes de graphiques (valeurs ≥ 1 000). */
export function formatCompact(montant: number): string {
  if (montant >= 1000) {
    const k = montant / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1).replace(".", ",")} k`;
  }
  return String(Math.round(montant));
}
