import { describe, expect, it } from "vitest";
import { construireLienWhatsApp, normaliserNumeroWhatsApp } from "./whatsapp";

describe("lien WhatsApp", () => {
  it("ne garde que les chiffres du numéro configuré", () => {
    expect(normaliserNumeroWhatsApp("+229 01 97 00 00 00")).toBe("2290197000000");
    expect(normaliserNumeroWhatsApp("00229-0197000000")).toBe("2290197000000");
  });

  it("refuse un numéro absent ou invalide : aucun lien, aucun numéro inventé", () => {
    expect(normaliserNumeroWhatsApp(null)).toBeNull();
    expect(normaliserNumeroWhatsApp("")).toBeNull();
    expect(normaliserNumeroWhatsApp("abc")).toBeNull();
    expect(normaliserNumeroWhatsApp("1234")).toBeNull();
    expect(normaliserNumeroWhatsApp("1".repeat(16))).toBeNull();
    expect(construireLienWhatsApp(undefined, "Bonjour")).toBeNull();
    expect(construireLienWhatsApp("", "Bonjour")).toBeNull();
  });

  it("construit un lien wa.me avec le message encodé", () => {
    const lien = construireLienWhatsApp("+229 01 97 00 00 00", "Bonjour DineTech, ça marche ?");
    expect(lien).toBe(`https://wa.me/2290197000000?text=${encodeURIComponent("Bonjour DineTech, ça marche ?")}`);
    expect(construireLienWhatsApp("+22901970000")).toBe("https://wa.me/22901970000");
  });
});
