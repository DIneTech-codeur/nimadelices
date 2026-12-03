import { createHmac } from "crypto";
import { describe, expect, it } from "vitest";
import { TOLERANCE_WEBHOOK_SECONDES, horodatageAcceptable, signatureValide } from "./fedapay";

const SECRET = "wh_secret_de_test";

function signer(corps: string, t: number, secret = SECRET): string {
  const s = createHmac("sha256", secret).update(`${t}.${corps}`).digest("hex");
  return `t=${t},s=${s}`;
}

describe("signature des webhooks FedaPay", () => {
  const corps = JSON.stringify({ name: "transaction.approved", entity: { id: 42, amount: 7500 } });
  const maintenant = Date.now();
  const t = Math.floor(maintenant / 1000);

  it("accepte une signature correcte et récente", () => {
    expect(signatureValide(corps, signer(corps, t), SECRET, maintenant)).toBe(true);
  });

  it("refuse une signature calculée avec un autre secret", () => {
    expect(signatureValide(corps, signer(corps, t, "mauvais-secret"), SECRET, maintenant)).toBe(false);
  });

  it("refuse un corps modifié après signature", () => {
    const entete = signer(corps, t);
    const corpsFalsifie = corps.replace("7500", "100");
    expect(signatureValide(corpsFalsifie, entete, SECRET, maintenant)).toBe(false);
  });

  it("refuse un en-tête absent ou malformé", () => {
    expect(signatureValide(corps, null, SECRET, maintenant)).toBe(false);
    expect(signatureValide(corps, "n-importe-quoi", SECRET, maintenant)).toBe(false);
    expect(signatureValide(corps, `s=abc`, SECRET, maintenant)).toBe(false);
  });

  it("refuse un webhook trop ancien (protection contre le rejeu)", () => {
    const ancien = t - (TOLERANCE_WEBHOOK_SECONDES + 60);
    expect(signatureValide(corps, signer(corps, ancien), SECRET, maintenant)).toBe(false);
  });

  it("valide les horodatages en secondes comme en millisecondes", () => {
    expect(horodatageAcceptable(String(t), maintenant)).toBe(true);
    expect(horodatageAcceptable(String(maintenant), maintenant)).toBe(true);
    expect(horodatageAcceptable(undefined, maintenant)).toBe(false);
    expect(horodatageAcceptable("abc", maintenant)).toBe(false);
    expect(horodatageAcceptable("0", maintenant)).toBe(false);
  });
});
