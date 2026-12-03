import { describe, expect, it } from "vitest";
import { libelleCanal, libelleRetrait, libelleTable, libelleTableCourt } from "./libelles";

describe("libellés des commandes à distance", () => {
  const surPlace = { aEmporter: false, tableNumero: 4, numero: "012" };
  const distance = { aEmporter: true, tableNumero: 0, numero: "012" };

  it("affiche la table pour une commande sur place", () => {
    expect(libelleTable(surPlace)).toBe("TABLE 4");
    expect(libelleTableCourt(surPlace)).toBe("Table 4");
    expect(libelleRetrait(surPlace)).toBe("Table 4");
  });

  it("affiche « À EMPORTER » et le retrait au comptoir pour une commande à distance", () => {
    expect(libelleTable(distance)).toBe("À EMPORTER #012");
    expect(libelleTableCourt(distance)).toBe("À emporter #012");
    expect(libelleRetrait(distance)).toBe("Retrait au comptoir");
    expect(libelleTable(distance)).not.toContain("TABLE 0");
  });
});

describe("canaux distincts", () => {
  it("nomme clairement chaque canal pour ne jamais les confondre", () => {
    expect(libelleCanal({ aEmporter: false })).toBe("Commande sur place");
    expect(libelleCanal({ aEmporter: true })).toBe("Commande à distance");
  });

  it("une commande à distance affiche son numéro, jamais « TABLE 0 »", () => {
    const texte = libelleTable({ aEmporter: true, tableNumero: 0, numero: "007" });
    expect(texte).toBe("À EMPORTER #007");
    expect(texte).not.toContain("TABLE");
  });
});
