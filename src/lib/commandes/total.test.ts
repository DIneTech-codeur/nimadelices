import { describe, expect, it } from "vitest";
import { ErreurCommande, calculerTotal, construireLignes, formaterNumero, fusionnerLignes, type PlatPourCommande } from "./total";

const RESTO_A = 1;
const RESTO_B = 2;

const plats: PlatPourCommande[] = [
  { id: 10, restaurantId: RESTO_A, nom: "Amiwo au poulet", prix: 2500, disponible: true },
  { id: 11, restaurantId: RESTO_A, nom: "Béninoise", prix: 600, disponible: true },
  { id: 12, restaurantId: RESTO_A, nom: "Capitaine braisé", prix: 4000, disponible: false },
  { id: 20, restaurantId: RESTO_B, nom: "Plat d'un autre restaurant", prix: 1, disponible: true },
];

describe("calcul du total côté serveur", () => {
  it("recalcule le total à partir des prix en base, jamais ceux du client", () => {
    const lignes = construireLignes(
      [
        { platId: 10, quantite: 2 },
        { platId: 11, quantite: 3 },
      ],
      plats,
      RESTO_A,
    );
    expect(lignes).toEqual([
      { platId: 10, nom: "Amiwo au poulet", prix: 2500, quantite: 2 },
      { platId: 11, nom: "Béninoise", prix: 600, quantite: 3 },
    ]);
    expect(calculerTotal(lignes)).toBe(2 * 2500 + 3 * 600);
  });

  it("fusionne les doublons du panier", () => {
    expect(
      fusionnerLignes([
        { platId: 10, quantite: 1 },
        { platId: 10, quantite: 2 },
      ]),
    ).toEqual([{ platId: 10, quantite: 3 }]);
    const lignes = construireLignes(
      [
        { platId: 11, quantite: 1 },
        { platId: 11, quantite: 1 },
      ],
      plats,
      RESTO_A,
    );
    expect(lignes).toHaveLength(1);
    expect(calculerTotal(lignes)).toBe(1200);
  });

  it("refuse un panier vide", () => {
    expect(() => construireLignes([], plats, RESTO_A)).toThrowError(ErreurCommande);
  });

  it("refuse une quantité invalide (0, négative, décimale, trop grande)", () => {
    for (const quantite of [0, -1, 1.5, 51]) {
      expect(() => construireLignes([{ platId: 10, quantite }], plats, RESTO_A)).toThrowError(/quantité/i);
    }
  });

  it("refuse un plat indisponible", () => {
    expect(() => construireLignes([{ platId: 12, quantite: 1 }], plats, RESTO_A)).toThrowError(/plus disponible/);
  });

  it("refuse un plat inconnu", () => {
    expect(() => construireLignes([{ platId: 999, quantite: 1 }], plats, RESTO_A)).toThrowError(/n'existe plus/);
  });
});

describe("isolation entre restaurants", () => {
  it("un plat d'un autre restaurant est traité comme inconnu", () => {
    expect(() => construireLignes([{ platId: 20, quantite: 1 }], plats, RESTO_A)).toThrowError(ErreurCommande);
  });

  it("le même plat est accepté pour son propre restaurant", () => {
    const lignes = construireLignes([{ platId: 20, quantite: 1 }], plats, RESTO_B);
    expect(calculerTotal(lignes)).toBe(1);
  });
});

describe("numéro court", () => {
  it("complète sur 3 chiffres", () => {
    expect(formaterNumero(1)).toBe("001");
    expect(formaterNumero(42)).toBe("042");
    expect(formaterNumero(1234)).toBe("1234");
  });
});
