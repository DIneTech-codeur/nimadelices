import { describe, expect, it } from "vitest";
import type { CommandeDto } from "@/lib/types";
import { DELAI_CLOTURE_SUIVI_MIN, vueSuiviClient } from "./suivi-client";

const MAINTENANT = Date.parse("2026-03-10T12:00:00Z");
const ilYa = (minutes: number) => new Date(MAINTENANT - minutes * 60_000).toISOString();

function commande(partiel: Partial<CommandeDto>): CommandeDto {
  return {
    id: 7,
    numero: "007",
    tableNumero: 4,
    aEmporter: false,
    repere: "B",
    nomClient: "Koffi",
    statut: "nouvelle",
    modePaiement: "cash",
    statutPaiement: "cash_paye",
    total: 4500,
    note: "Sans piment",
    referencePaiement: null,
    estSimulee: false,
    recueParClient: false,
    creeLe: ilYa(30),
    misAJourLe: ilYa(1),
    lignes: [{ id: 1, nom: "Poulet braisé", prix: 3500, quantite: 1 }],
    ...partiel,
  };
}

describe("clôture du suivi côté client", () => {
  it("garde le suivi ouvert tant que la commande n'est pas terminée", () => {
    for (const statut of ["nouvelle", "en_preparation", "prete"] as const) {
      const vue = vueSuiviClient(commande({ statut, misAJourLe: ilYa(60) }), MAINTENANT);
      expect(vue.clos).toBe(false);
    }
  });

  it("garde le suivi ouvert juste après « servie » pour laisser le temps de confirmer", () => {
    expect(vueSuiviClient(commande({ statut: "servie", misAJourLe: ilYa(1) }), MAINTENANT).clos).toBe(false);
  });

  it("clôt le suivi dès que le client confirme la réception", () => {
    const vue = vueSuiviClient(commande({ statut: "servie", recueParClient: true, misAJourLe: ilYa(0) }), MAINTENANT);
    expect(vue).toMatchObject({ clos: true, raison: "recue", id: 7, numero: "007", tableNumero: 4 });
  });

  it("clôt le suivi tout seul si le client part sans appuyer", () => {
    const vue = vueSuiviClient(commande({ statut: "servie", misAJourLe: ilYa(DELAI_CLOTURE_SUIVI_MIN) }), MAINTENANT);
    expect(vue).toMatchObject({ clos: true, raison: "expiree" });
    expect(vueSuiviClient(commande({ statut: "servie", misAJourLe: ilYa(DELAI_CLOTURE_SUIVI_MIN - 1) }), MAINTENANT).clos).toBe(false);
  });

  it("clôt aussi le suivi d'une commande annulée après le délai, avec le bon motif", () => {
    const vue = vueSuiviClient(commande({ statut: "annulee", misAJourLe: ilYa(DELAI_CLOTURE_SUIVI_MIN + 2) }), MAINTENANT);
    expect(vue).toMatchObject({ clos: true, raison: "annulee" });
  });

  it("une fois clos, ne renvoie AUCUNE donnée de commande au client (ni plats, ni montant, ni remarque)", () => {
    const vue = vueSuiviClient(commande({ statut: "servie", recueParClient: true }), MAINTENANT);
    const json = JSON.stringify(vue);
    expect(json).not.toContain("Poulet");
    expect(json).not.toContain("4500");
    expect(json).not.toContain("Sans piment");
    expect(json).not.toContain("Koffi");
    expect(vue).not.toHaveProperty("commande");
    expect(vue).not.toHaveProperty("lignes");
  });

  it("une commande en cours ne se clôt jamais, même très ancienne (seule la fin de service compte)", () => {
    expect(vueSuiviClient(commande({ statut: "en_preparation", misAJourLe: ilYa(600) }), MAINTENANT).clos).toBe(false);
  });
});
