/**
 * Agrégation des statistiques - logique PURE (sans base de données), testée.
 * Tous les chiffres du tableau de bord viennent des commandes réellement
 * enregistrées : rien n'est inventé ni tiré au hasard ici.
 */
import type { ModePaiement, StatutCommande, StatutPaiement } from "@/lib/commandes/statuts";
import { estPayee } from "@/lib/commandes/statuts";
import {
  ajouterJoursISO,
  bornesJour,
  dateLocaleISO,
  ecartJours,
  estDateISOValide,
  formatDateCourte,
  formatJourCourt,
  heureLocale,
  lundiDeLaSemaineISO,
  premierDuMoisISO,
  premierDuMoisSuivantISO,
} from "@/lib/dates";

export const FILTRES_PERIODE = ["aujourdhui", "semaine", "mois", "perso"] as const;
export type FiltrePeriode = (typeof FILTRES_PERIODE)[number];

export type Periode = {
  filtre: FiltrePeriode;
  /** Début inclus / fin exclue (instants UTC). */
  debut: Date;
  fin: Date;
  debutISO: string;
  /** Dernier jour inclus. */
  finISO: string;
  granularite: "heure" | "jour";
  libelle: string;
};

/** Une période personnalisée est limitée à 92 jours (lisibilité du graphique). */
export const JOURS_MAX_PERIODE = 92;

export function estFiltrePeriode(valeur: string | undefined): valeur is FiltrePeriode {
  return !!valeur && (FILTRES_PERIODE as readonly string[]).includes(valeur);
}

export function calculerPeriode(
  filtre: FiltrePeriode,
  maintenant: Date,
  du?: string | null,
  au?: string | null,
): Periode {
  const aujourdhui = dateLocaleISO(maintenant);
  let effectif: FiltrePeriode = filtre;
  let debutISO = aujourdhui;
  let finISO = aujourdhui;
  let libelle = "Aujourd'hui";

  if (filtre === "semaine") {
    debutISO = lundiDeLaSemaineISO(aujourdhui);
    finISO = ajouterJoursISO(debutISO, 6);
    libelle = "Cette semaine";
  } else if (filtre === "mois") {
    debutISO = premierDuMoisISO(aujourdhui);
    finISO = ajouterJoursISO(premierDuMoisSuivantISO(aujourdhui), -1);
    libelle = "Ce mois";
  } else if (filtre === "perso") {
    if (du && au && estDateISOValide(du) && estDateISOValide(au)) {
      const [premier, dernier] = du <= au ? [du, au] : [au, du];
      debutISO = premier;
      finISO = ecartJours(premier, dernier) > JOURS_MAX_PERIODE - 1 ? ajouterJoursISO(premier, JOURS_MAX_PERIODE - 1) : dernier;
      libelle = debutISO === finISO ? formatDateCourte(debutISO) : `Du ${formatDateCourte(debutISO)} au ${formatDateCourte(finISO)}`;
    } else {
      effectif = "aujourdhui"; // dates absentes ou invalides : on retombe sur aujourd'hui
    }
  }

  return {
    filtre: effectif,
    debut: bornesJour(debutISO).debut,
    fin: bornesJour(finISO).fin,
    debutISO,
    finISO,
    granularite: debutISO === finISO ? "heure" : "jour",
    libelle,
  };
}

export type CommandeStat = {
  creeLe: Date;
  total: number;
  statut: StatutCommande;
  modePaiement: ModePaiement;
  statutPaiement: StatutPaiement;
  estSimulee: boolean;
};

export type Seau = { cle: string; libelle: string; commandes: number; chiffreAffaires: number };

/** Ventes par heure (période d'un jour) ou par jour. Les commandes annulées sont exclues. */
export function agregerVentes(commandes: CommandeStat[], periode: Periode): Seau[] {
  const valides = commandes.filter((c) => c.statut !== "annulee");

  if (periode.granularite === "heure") {
    const heures = valides.map((c) => heureLocale(c.creeLe));
    const min = Math.min(8, ...heures);
    const max = Math.max(22, ...heures);
    const seaux: Seau[] = [];
    for (let h = min; h <= max; h++) seaux.push({ cle: String(h), libelle: `${h}h`, commandes: 0, chiffreAffaires: 0 });
    for (const c of valides) {
      const seau = seaux[heureLocale(c.creeLe) - min];
      if (seau) {
        seau.commandes += 1;
        seau.chiffreAffaires += c.total;
      }
    }
    return seaux;
  }

  const seaux: Seau[] = [];
  const index = new Map<string, Seau>();
  for (let jour = periode.debutISO; jour <= periode.finISO; jour = ajouterJoursISO(jour, 1)) {
    const seau = { cle: jour, libelle: formatJourCourt(jour), commandes: 0, chiffreAffaires: 0 };
    seaux.push(seau);
    index.set(jour, seau);
  }
  for (const c of valides) {
    const seau = index.get(dateLocaleISO(c.creeLe));
    if (seau) {
      seau.commandes += 1;
      seau.chiffreAffaires += c.total;
    }
  }
  return seaux;
}

export type Resume = {
  nbCommandes: number;
  nbAnnulees: number;
  /** Reçues, en préparation ou prêtes (pas encore servies). */
  enAttente: number;
  terminees: number;
  chiffreAffaires: number;
  panierMoyen: number;
  encaisse: number;
  cash: { nb: number; montant: number };
  mobileMoney: { nb: number; montant: number };
  heurePointe: number | null;
  nbSimulees: number;
};

export function resumer(commandes: CommandeStat[]): Resume {
  const valides = commandes.filter((c) => c.statut !== "annulee");
  const somme = (liste: CommandeStat[]) => liste.reduce((s, c) => s + c.total, 0);
  const cash = valides.filter((c) => c.modePaiement === "cash");
  const mm = valides.filter((c) => c.modePaiement === "mobile_money");
  const chiffreAffaires = somme(valides);

  const parHeure = new Map<number, number>();
  for (const c of valides) parHeure.set(heureLocale(c.creeLe), (parHeure.get(heureLocale(c.creeLe)) ?? 0) + 1);
  let heurePointe: number | null = null;
  let meilleur = 0;
  for (const [heure, nb] of [...parHeure.entries()].sort((a, b) => a[0] - b[0])) {
    if (nb > meilleur) {
      meilleur = nb;
      heurePointe = heure;
    }
  }

  return {
    nbCommandes: valides.length,
    nbAnnulees: commandes.length - valides.length,
    enAttente: valides.filter((c) => c.statut === "nouvelle" || c.statut === "en_preparation" || c.statut === "prete").length,
    terminees: valides.filter((c) => c.statut === "servie").length,
    chiffreAffaires,
    panierMoyen: valides.length ? Math.round(chiffreAffaires / valides.length) : 0,
    encaisse: somme(valides.filter((c) => estPayee(c.statutPaiement))),
    cash: { nb: cash.length, montant: somme(cash) },
    mobileMoney: { nb: mm.length, montant: somme(mm) },
    heurePointe,
    nbSimulees: commandes.filter((c) => c.estSimulee).length,
  };
}
