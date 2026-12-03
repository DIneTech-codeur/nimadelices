import { describe, expect, it } from "vitest";
import { etatDesTables } from "./etat";

describe("état des tables", () => {
  const numeros = [1, 2, 3, 4];

  it("une table sans commande en cours est libre", () => {
    const etats = etatDesTables(numeros, []);
    expect(etats.get(1)).toEqual({ etat: "libre", nb: 0 });
  });

  it("reçue ou en préparation → commande en cours", () => {
    const etats = etatDesTables(numeros, [
      { tableNumero: 2, statut: "nouvelle" },
      { tableNumero: 3, statut: "en_preparation" },
    ]);
    expect(etats.get(2)?.etat).toBe("en_cours");
    expect(etats.get(3)?.etat).toBe("en_cours");
  });

  it("une commande prête rend la table « à servir », même s'il y en a d'autres en cours", () => {
    const etats = etatDesTables(numeros, [
      { tableNumero: 4, statut: "en_preparation" },
      { tableNumero: 4, statut: "prete" },
    ]);
    expect(etats.get(4)).toEqual({ etat: "a_servir", nb: 2 });
  });

  it("les commandes servies ou annulées libèrent la table", () => {
    const etats = etatDesTables(numeros, [
      { tableNumero: 1, statut: "servie" },
      { tableNumero: 1, statut: "annulee" },
    ]);
    expect(etats.get(1)).toEqual({ etat: "libre", nb: 0 });
  });
});
