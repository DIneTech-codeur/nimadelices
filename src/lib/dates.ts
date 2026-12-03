/**
 * Utilitaires de dates.
 * Le Bénin est en UTC+1 toute l'année (pas d'heure d'été) : on peut calculer
 * les bornes de journée de façon déterministe sans dépendre du fuseau du serveur.
 */
export const FUSEAU = "Africa/Porto-Novo";
const DECALAGE_MS = 60 * 60 * 1000;
const JOUR_MS = 24 * 60 * 60 * 1000;

/** Début de la journée (00h00 au Bénin) contenant l'instant donné. */
export function debutJournee(reference: Date = new Date()): Date {
  const local = new Date(reference.getTime() + DECALAGE_MS);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - DECALAGE_MS);
}

/** Date locale au format « AAAA-MM-JJ ». */
export function dateLocaleISO(reference: Date = new Date()): string {
  return new Date(reference.getTime() + DECALAGE_MS).toISOString().slice(0, 10);
}

/** Bornes [début, fin[ d'une journée donnée au format « AAAA-MM-JJ ». */
export function bornesJour(dateISO: string): { debut: Date; fin: Date } {
  const debut = new Date(`${dateISO}T00:00:00+01:00`);
  return { debut, fin: new Date(debut.getTime() + JOUR_MS) };
}

export function estDateISOValide(valeur: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(valeur) && !Number.isNaN(Date.parse(`${valeur}T00:00:00Z`));
}

/** « 14:35 » en heure du Bénin. */
export function formatHeure(date: Date | string): string {
  return new Date(date).toLocaleTimeString("fr-FR", {
    timeZone: FUSEAU,
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** « lundi 3 juin 2024 ». */
export function formatDateLongue(dateISO: string): string {
  return new Date(`${dateISO}T12:00:00+01:00`).toLocaleDateString("fr-FR", {
    timeZone: FUSEAU,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Horodatage serveur (ms) transmis aux composants clients pour les calculs
 * « il y a X min » : on n'utilise jamais l'horloge du téléphone, souvent fausse.
 * (Appelé une fois par requête dans les composants serveur.)
 */
export function horodatage(): number {
  return Date.now();
}

/** Nombre de minutes écoulées (jamais négatif). */
export function minutesDepuis(date: Date | string, maintenant: number = Date.now()): number {
  return Math.max(0, Math.floor((maintenant - new Date(date).getTime()) / 60000));
}

/* ------------------------------------------------------------------ */
/*  Calculs de périodes (aujourd'hui, semaine, mois, personnalisée)    */
/* ------------------------------------------------------------------ */

/** « 2024-06-03 » + n jours → « 2024-06-06 » (calcul sur le calendrier, sans fuseau). */
export function ajouterJoursISO(dateISO: string, n: number): string {
  return new Date(Date.parse(`${dateISO}T12:00:00Z`) + n * JOUR_MS).toISOString().slice(0, 10);
}

/** Nombre de jours entre deux dates ISO (fin - début). */
export function ecartJours(debutISO: string, finISO: string): number {
  return Math.round((Date.parse(`${finISO}T12:00:00Z`) - Date.parse(`${debutISO}T12:00:00Z`)) / JOUR_MS);
}

/** Heure locale (0-23) d'un instant, en heure du Bénin. */
export function heureLocale(date: Date): number {
  return new Date(date.getTime() + DECALAGE_MS).getUTCHours();
}

/** Lundi de la semaine contenant la date donnée. */
export function lundiDeLaSemaineISO(dateISO: string): string {
  const jourSemaine = new Date(`${dateISO}T12:00:00Z`).getUTCDay(); // 0 = dimanche
  return ajouterJoursISO(dateISO, -((jourSemaine + 6) % 7));
}

export function premierDuMoisISO(dateISO: string): string {
  return `${dateISO.slice(0, 8)}01`;
}

export function premierDuMoisSuivantISO(dateISO: string): string {
  const annee = Number(dateISO.slice(0, 4));
  const mois = Number(dateISO.slice(5, 7));
  return mois === 12 ? `${annee + 1}-01-01` : `${annee}-${String(mois + 1).padStart(2, "0")}-01`;
}

/** « lun. 3 » */
export function formatJourCourt(dateISO: string): string {
  return new Date(`${dateISO}T12:00:00Z`).toLocaleDateString("fr-FR", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
  });
}

/** « 3 juin » */
export function formatDateCourte(dateISO: string): string {
  return new Date(`${dateISO}T12:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", day: "numeric", month: "short" });
}

/** « 3 juin 14:35 » */
export function formatDateHeure(date: Date | string): string {
  return new Date(date).toLocaleString("fr-FR", {
    timeZone: FUSEAU,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
