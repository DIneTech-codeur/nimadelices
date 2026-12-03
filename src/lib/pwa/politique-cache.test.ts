import { describe, expect, it } from "vitest";
import { cheminPrive, politiqueCache } from "./politique-cache";

describe("politique de cache du service worker", () => {
  it("ne met JAMAIS en cache les API (commandes, paiements, administration)", () => {
    expect(politiqueCache("/api/commandes", "GET")).toBe("jamais");
    expect(politiqueCache("/api/commandes/12?t=jeton", "GET")).toBe("jamais");
    expect(politiqueCache("/api/admin/demo", "POST")).toBe("jamais");
    expect(politiqueCache("/api/paiement/webhook/simule", "POST")).toBe("jamais");
    expect(politiqueCache("/api/images/plat/3", "GET")).toBe("jamais");
  });

  it("ne met jamais en cache les pages protégées", () => {
    for (const chemin of ["/admin", "/admin?periode=mois", "/admin/menu", "/admin/parametres", "/cuisine", "/serveur"]) {
      expect(politiqueCache(chemin, "GET")).toBe("jamais");
    }
  });

  it("ne met jamais en cache les pages client (jeton de suivi)", () => {
    expect(politiqueCache("/restaurant/nima-delices/table/1", "GET")).toBe("jamais");
    expect(politiqueCache("/restaurant/nima-delices/commande/42?t=secret", "GET")).toBe("jamais");
    expect(cheminPrive("/restaurant/x/commande/1")).toBe(true);
  });

  it("met en cache uniquement les fichiers statiques", () => {
    expect(politiqueCache("/_next/static/chunks/main.js", "GET")).toBe("cache-puis-reseau");
    expect(politiqueCache("/icons/icon-192.png", "GET")).toBe("cache-puis-reseau");
    expect(politiqueCache("/images/menu/poulet.jpg", "GET")).toBe("cache-puis-reseau");
    expect(politiqueCache("/manifest.json", "GET")).toBe("cache-puis-reseau");
  });

  it("sert les pages publiques depuis le réseau avec repli hors-connexion", () => {
    expect(politiqueCache("/", "GET")).toBe("reseau-seul");
    expect(politiqueCache("/hors-connexion", "GET")).toBe("reseau-seul");
  });

  it("laisse passer sans cache toutes les requêtes non-GET", () => {
    expect(politiqueCache("/restaurant/x/table/1", "POST")).toBe("jamais");
    expect(politiqueCache("/_next/static/a.js", "POST")).toBe("jamais");
    expect(politiqueCache("/sw.js", "GET")).toBe("jamais");
  });
});
