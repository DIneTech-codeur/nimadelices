/**
 * Repère de table : plusieurs clients peuvent commander à la même table, avec
 * les mêmes plats ou non. Chaque commande reçoit un repère (A, B, C…) affiché
 * partout (cuisine, serveur, patron, suivi client) pour ne jamais les mélanger.
 * Fonctions pures, testées.
 */

const LETTRES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Premier repère libre : A, B, … Z, puis A2, B2, … */
export function choisirRepere(utilises: Iterable<string | null | undefined>): string {
  const pris = new Set<string>();
  for (const repere of utilises) if (repere) pris.add(repere);

  for (let tour = 1; ; tour++) {
    for (const lettre of LETTRES) {
      const candidat = tour === 1 ? lettre : `${lettre}${tour}`;
      if (!pris.has(candidat)) return candidat;
    }
  }
}

/** Nettoie le prénom saisi par le client : espaces réduits, caractères de contrôle retirés, 30 max. */
export function nettoyerNomClient(brut: string | null | undefined): string | null {
  if (!brut) return null;
  const propre = brut
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 30);
  return propre.length > 0 ? propre : null;
}

/** Une couleur stable par repère (classes complètes pour que Tailwind les détecte). */
const PALETTE = [
  "bg-violet-100 text-violet-800",
  "bg-sky-100 text-sky-800",
  "bg-rose-100 text-rose-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-900",
  "bg-fuchsia-100 text-fuchsia-800",
  "bg-teal-100 text-teal-800",
  "bg-indigo-100 text-indigo-800",
] as const;

export function classeCouleurRepere(repere: string | null | undefined): string {
  if (!repere) return "bg-beige text-encre";
  const index = LETTRES.indexOf(repere.charAt(0).toUpperCase());
  return PALETTE[(index < 0 ? 0 : index) % PALETTE.length]!;
}
