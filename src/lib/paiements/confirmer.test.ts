import { describe, expect, it } from "vitest";
import { montantConforme, statutApresConfirmation } from "./regles";

describe("confirmation de paiement (idempotence)", () => {
  it("confirme un paiement Mobile Money en attente", () => {
    expect(statutApresConfirmation({ statutPaiement: "mm_en_attente", modePaiement: "mobile_money" }, "paye")).toBe("mm_paye");
  });

  it("marque un échec lorsque le fournisseur refuse", () => {
    expect(statutApresConfirmation({ statutPaiement: "mm_en_attente", modePaiement: "mobile_money" }, "echoue")).toBe("echoue");
  });

  it("ne « dé-paie » jamais une commande déjà payée (double confirmation)", () => {
    expect(statutApresConfirmation({ statutPaiement: "mm_paye", modePaiement: "mobile_money" }, "paye")).toBeNull();
    expect(statutApresConfirmation({ statutPaiement: "mm_paye", modePaiement: "mobile_money" }, "echoue")).toBeNull();
  });

  it("ignore un webhook Mobile Money sur une commande en espèces", () => {
    expect(statutApresConfirmation({ statutPaiement: "cash_a_payer", modePaiement: "cash" }, "paye")).toBeNull();
    expect(statutApresConfirmation({ statutPaiement: "cash_paye", modePaiement: "cash" }, "echoue")).toBeNull();
  });

  it("garde « en attente » tant que le fournisseur n'a pas tranché", () => {
    expect(statutApresConfirmation({ statutPaiement: "mm_en_attente", modePaiement: "mobile_money" }, "en_attente")).toBe("mm_en_attente");
  });
});

describe("contrôle des montants", () => {
  it("accepte un montant identique", () => {
    expect(montantConforme(7500, 7500)).toBe(true);
  });

  it("accepte l'absence de montant (fournisseur qui n'en transmet pas)", () => {
    expect(montantConforme(undefined, 7500)).toBe(true);
  });

  it("refuse un montant différent, nul ou non entier", () => {
    expect(montantConforme(100, 7500)).toBe(false);
    expect(montantConforme(0, 7500)).toBe(false);
    expect(montantConforme(7500.5, 7500)).toBe(false);
  });
});
