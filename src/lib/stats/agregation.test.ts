import { describe, expect, it } from "vitest";
import { agregerVentes, calculerPeriode, resumer, type CommandeStat } from "./agregation";

// Mercredi 5 juin 2024, 11h à Cotonou (UTC+1)
const MAINTENANT = new Date("2024-06-05T10:00:00Z");

function commande(partiel: Partial<Omit<CommandeStat, "creeLe">> & { creeLe: string }): CommandeStat {
  return {
    total: 1000,
    statut: "servie",
    modePaiement: "cash",
    statutPaiement: "cash_paye",
    estSimulee: false,
    ...partiel,
    creeLe: new Date(partiel.creeLe),
  };
}

describe("calculerPeriode", () => {
  it("aujourd'hui : une journée, par heure", () => {
    const p = calculerPeriode("aujourdhui", MAINTENANT);
    expect(p.debutISO).toBe("2024-06-05");
    expect(p.finISO).toBe("2024-06-05");
    expect(p.granularite).toBe("heure");
    expect(p.fin.getTime() - p.debut.getTime()).toBe(24 * 3600 * 1000);
  });

  it("cette semaine : du lundi au dimanche, par jour", () => {
    const p = calculerPeriode("semaine", MAINTENANT);
    expect(p.debutISO).toBe("2024-06-03");
    expect(p.finISO).toBe("2024-06-09");
    expect(p.granularite).toBe("jour");
  });

  it("ce mois : du 1er au dernier jour du mois", () => {
    const p = calculerPeriode("mois", MAINTENANT);
    expect(p.debutISO).toBe("2024-06-01");
    expect(p.finISO).toBe("2024-06-30");
    const decembre = calculerPeriode("mois", new Date("2024-12-15T10:00:00Z"));
    expect(decembre.finISO).toBe("2024-12-31");
  });

  it("période personnalisée : dates inversées remises dans l'ordre, plafond de 92 jours", () => {
    const inversee = calculerPeriode("perso", MAINTENANT, "2024-06-10", "2024-06-01");
    expect(inversee.debutISO).toBe("2024-06-01");
    expect(inversee.finISO).toBe("2024-06-10");
    const longue = calculerPeriode("perso", MAINTENANT, "2024-01-01", "2024-12-31");
    expect(longue.debutISO).toBe("2024-01-01");
    expect(longue.finISO).toBe("2024-04-01"); // 92 jours inclus
  });

  it("période personnalisée sans dates valides : retombe sur aujourd'hui", () => {
    const p = calculerPeriode("perso", MAINTENANT, "pas-une-date", undefined);
    expect(p.filtre).toBe("aujourdhui");
    expect(p.debutISO).toBe("2024-06-05");
  });
});

describe("agregerVentes", () => {
  it("regroupe par heure locale et ignore les commandes annulées", () => {
    const p = calculerPeriode("aujourdhui", MAINTENANT);
    const seaux = agregerVentes(
      [
        commande({ creeLe: "2024-06-05T12:10:00Z", total: 2000 }), // 13h locale
        commande({ creeLe: "2024-06-05T12:50:00Z", total: 3500 }), // 13h locale
        commande({ creeLe: "2024-06-05T07:00:00Z", total: 1000 }), // 8h locale
        commande({ creeLe: "2024-06-05T12:30:00Z", total: 9999, statut: "annulee" }),
      ],
      p,
    );
    expect(seaux.find((s) => s.cle === "13")).toMatchObject({ commandes: 2, chiffreAffaires: 5500 });
    expect(seaux.find((s) => s.cle === "8")).toMatchObject({ commandes: 1, chiffreAffaires: 1000 });
    expect(seaux.reduce((s, x) => s + x.chiffreAffaires, 0)).toBe(6500);
  });

  it("élargit la plage d'heures si une commande arrive tard le soir", () => {
    const p = calculerPeriode("aujourdhui", MAINTENANT);
    const seaux = agregerVentes([commande({ creeLe: "2024-06-05T22:30:00Z" })], p); // 23h30 locale
    expect(seaux.at(-1)?.cle).toBe("23");
    expect(seaux.at(-1)?.commandes).toBe(1);
  });

  it("regroupe par jour sur une semaine, en comptant les jours sans vente", () => {
    const p = calculerPeriode("semaine", MAINTENANT);
    const seaux = agregerVentes(
      [commande({ creeLe: "2024-06-03T12:00:00Z", total: 4000 }), commande({ creeLe: "2024-06-05T12:00:00Z", total: 1500 })],
      p,
    );
    expect(seaux).toHaveLength(7);
    expect(seaux[0]).toMatchObject({ cle: "2024-06-03", commandes: 1, chiffreAffaires: 4000 });
    expect(seaux[1]).toMatchObject({ cle: "2024-06-04", commandes: 0, chiffreAffaires: 0 });
    expect(seaux[2]).toMatchObject({ cle: "2024-06-05", commandes: 1, chiffreAffaires: 1500 });
  });

  it("une commande passée à 00h30 locale compte pour le jour local, pas pour le jour UTC", () => {
    const p = calculerPeriode("semaine", MAINTENANT);
    const seaux = agregerVentes([commande({ creeLe: "2024-06-03T23:30:00Z", total: 700 })], p); // 04/06 00h30 locale
    expect(seaux.find((s) => s.cle === "2024-06-04")?.chiffreAffaires).toBe(700);
    expect(seaux.find((s) => s.cle === "2024-06-03")?.chiffreAffaires).toBe(0);
  });
});

describe("resumer", () => {
  const liste: CommandeStat[] = [
    commande({ creeLe: "2024-06-05T12:00:00Z", total: 3000, statut: "servie", modePaiement: "cash", statutPaiement: "cash_paye" }),
    commande({ creeLe: "2024-06-05T12:30:00Z", total: 2000, statut: "prete", modePaiement: "mobile_money", statutPaiement: "mm_paye" }),
    commande({ creeLe: "2024-06-05T14:00:00Z", total: 1000, statut: "nouvelle", modePaiement: "cash", statutPaiement: "cash_a_payer", estSimulee: true }),
    commande({ creeLe: "2024-06-05T15:00:00Z", total: 8000, statut: "annulee", modePaiement: "cash", statutPaiement: "cash_a_payer" }),
  ];

  it("calcule chiffre d'affaires, panier moyen et compteurs sans les annulées", () => {
    const r = resumer(liste);
    expect(r.nbCommandes).toBe(3);
    expect(r.nbAnnulees).toBe(1);
    expect(r.chiffreAffaires).toBe(6000);
    expect(r.panierMoyen).toBe(2000);
    expect(r.enAttente).toBe(2); // prête + nouvelle
    expect(r.terminees).toBe(1);
    expect(r.encaisse).toBe(5000);
    expect(r.nbSimulees).toBe(1);
  });

  it("répartit espèces et Mobile Money", () => {
    const r = resumer(liste);
    expect(r.cash).toEqual({ nb: 2, montant: 4000 });
    expect(r.mobileMoney).toEqual({ nb: 1, montant: 2000 });
  });

  it("trouve l'heure de pointe (heure locale)", () => {
    expect(resumer(liste).heurePointe).toBe(13); // 2 commandes entre 12h00Z et 12h30Z = 13h locale
  });

  it("gère une liste vide sans division par zéro", () => {
    const r = resumer([]);
    expect(r).toMatchObject({ nbCommandes: 0, panierMoyen: 0, chiffreAffaires: 0, heurePointe: null });
  });
});
