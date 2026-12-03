import { describe, expect, it } from "vitest";
import { MESSAGE_REFUS_ENCAISSEMENT, messageRefusStatut, roleAutoriseEncaissement, roleAutoriseStatut } from "./permissions";

describe("rôles : qui fait quoi", () => {
  it("la cuisine prépare mais ne sert pas", () => {
    expect(roleAutoriseStatut("cuisine", "en_preparation")).toBe(true);
    expect(roleAutoriseStatut("cuisine", "prete")).toBe(true);
    expect(roleAutoriseStatut("cuisine", "annulee")).toBe(true);
    expect(roleAutoriseStatut("cuisine", "servie")).toBe(false);
  });

  it("le serveur sert uniquement : il ne prépare pas et n'annule pas", () => {
    expect(roleAutoriseStatut("serveur", "servie")).toBe(true);
    expect(roleAutoriseStatut("serveur", "en_preparation")).toBe(false);
    expect(roleAutoriseStatut("serveur", "prete")).toBe(false);
    expect(roleAutoriseStatut("serveur", "annulee")).toBe(false);
  });

  it("le patron a tous les droits de supervision", () => {
    for (const statut of ["en_preparation", "prete", "servie", "annulee"] as const) {
      expect(roleAutoriseStatut("patron", statut)).toBe(true);
    }
  });

  it("personne ne peut remettre une commande à « nouvelle »", () => {
    for (const role of ["patron", "cuisine", "serveur"] as const) expect(roleAutoriseStatut(role, "nouvelle")).toBe(false);
  });

  it("le cash est encaissé par le serveur (et le patron), JAMAIS par la cuisine", () => {
    expect(roleAutoriseEncaissement("serveur")).toBe(true);
    expect(roleAutoriseEncaissement("patron")).toBe(true);
    expect(roleAutoriseEncaissement("cuisine")).toBe(false);
  });

  it("explique clairement chaque refus", () => {
    expect(messageRefusStatut("cuisine", "servie")).toMatch(/serveur/);
    expect(messageRefusStatut("serveur", "prete")).toMatch(/servie/);
    expect(MESSAGE_REFUS_ENCAISSEMENT).toMatch(/serveur/);
  });
});
