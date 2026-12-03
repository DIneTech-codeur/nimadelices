import { describe, expect, it } from "vitest";
import { memeOrigine, requeteMemeOrigine } from "./origine";

function requete(headers: Record<string, string>): Request {
  return new Request("https://dinetech.app/api/demo/reset", { method: "POST", headers });
}

describe("contrôle d'origine (CSRF)", () => {
  it("accepte la même origine", () => {
    expect(memeOrigine("https://dinetech.app", "dinetech.app")).toBe(true);
    expect(memeOrigine("http://localhost:3000", "localhost:3000")).toBe(true);
  });

  it("refuse une origine étrangère, malformée ou absente", () => {
    expect(memeOrigine("https://pirate.example", "dinetech.app")).toBe(false);
    expect(memeOrigine("javascript:alert(1)", "dinetech.app")).toBe(false);
    expect(memeOrigine("pas-une-url", "dinetech.app")).toBe(false);
    expect(memeOrigine(null, "dinetech.app")).toBe(false);
    expect(memeOrigine("https://dinetech.app", null)).toBe(false);
  });

  it("accepte une requête same-origin avec Origin", () => {
    expect(requeteMemeOrigine(requete({ origin: "https://dinetech.app", host: "dinetech.app" }))).toBe(true);
  });

  it("refuse une requête issue d'un autre site", () => {
    expect(requeteMemeOrigine(requete({ origin: "https://pirate.example", host: "dinetech.app" }))).toBe(false);
    expect(requeteMemeOrigine(requete({ origin: "https://dinetech.app", host: "dinetech.app", "sec-fetch-site": "cross-site" }))).toBe(false);
  });

  it("sans Origin, exige l'en-tête d'action explicite", () => {
    expect(requeteMemeOrigine(requete({ host: "dinetech.app" }))).toBe(false);
    expect(requeteMemeOrigine(requete({ host: "dinetech.app", "x-dinetech-action": "demo-reset" }))).toBe(true);
  });
});
