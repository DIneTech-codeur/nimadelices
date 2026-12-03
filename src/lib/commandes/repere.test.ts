import { describe, expect, it } from "vitest";
import { choisirRepere, classeCouleurRepere, nettoyerNomClient } from "./repere";

describe("repère de table (plusieurs clients à la même table)", () => {
  it("commence à A, puis B, C…", () => {
    expect(choisirRepere([])).toBe("A");
    expect(choisirRepere(["A"])).toBe("B");
    expect(choisirRepere(["A", "B"])).toBe("C");
  });

  it("réutilise un repère libéré (commande annulée ou client parti)", () => {
    expect(choisirRepere(["B", "C"])).toBe("A");
    expect(choisirRepere(["A", "C"])).toBe("B");
  });

  it("ignore les commandes sans repère (anciennes commandes)", () => {
    expect(choisirRepere([null, undefined, "A"])).toBe("B");
  });

  it("ne donne jamais deux fois le même repère, même après Z", () => {
    const tous = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    expect(choisirRepere(tous)).toBe("A2");
    expect(choisirRepere([...tous, "A2"])).toBe("B2");
  });

  it("attribue une suite de repères tous différents", () => {
    const pris: string[] = [];
    for (let i = 0; i < 60; i++) pris.push(choisirRepere(pris));
    expect(new Set(pris).size).toBe(60);
  });

  it("donne une couleur stable à chaque repère, différente d'un client à l'autre", () => {
    expect(classeCouleurRepere("A")).toBe(classeCouleurRepere("A"));
    expect(classeCouleurRepere("A")).not.toBe(classeCouleurRepere("B"));
    expect(classeCouleurRepere(null)).toContain("bg-beige");
  });
});

describe("prénom ou repère libre du client", () => {
  it("nettoie les espaces et limite à 30 caractères", () => {
    expect(nettoyerNomClient("  Koffi   Mensah ")).toBe("Koffi Mensah");
    expect(nettoyerNomClient("x".repeat(80))).toHaveLength(30);
  });

  it("retire les caractères de contrôle", () => {
    expect(nettoyerNomClient("Ko\u0000ff\ni")).toBe("Ko ff i");
  });

  it("renvoie null pour une saisie vide", () => {
    expect(nettoyerNomClient("")).toBeNull();
    expect(nettoyerNomClient("   ")).toBeNull();
    expect(nettoyerNomClient(undefined)).toBeNull();
  });
});
