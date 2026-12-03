import { describe, expect, it } from "vitest";
import { ErreurConfigurationSecurite, LONGUEUR_MIN_SECRET, estHoteLocal, optionsCookieSession, protocoleHttps, secretSession } from "./secret";

describe("secret de session", () => {
  it("accepte un secret de production suffisamment long", () => {
    const secret = secretSession({ SESSION_SECRET: "a".repeat(LONGUEUR_MIN_SECRET), NODE_ENV: "production" });
    expect(secret.byteLength).toBe(LONGUEUR_MIN_SECRET);
  });

  it("REFUSE de démarrer une session en production sans SESSION_SECRET", () => {
    expect(() => secretSession({ NODE_ENV: "production" })).toThrowError(ErreurConfigurationSecurite);
    expect(() => secretSession({ SESSION_SECRET: "   ", NODE_ENV: "production" })).toThrowError(ErreurConfigurationSecurite);
  });

  it("REFUSE un secret de production trop court (moins de 32 caractères)", () => {
    expect(() => secretSession({ SESSION_SECRET: "trop-court", NODE_ENV: "production" })).toThrowError(/32/);
    expect(() => secretSession({ SESSION_SECRET: "a".repeat(LONGUEUR_MIN_SECRET - 1), NODE_ENV: "production" })).toThrow();
    expect(secretSession({ SESSION_SECRET: "b".repeat(LONGUEUR_MIN_SECRET), NODE_ENV: "production" })).toHaveLength(32);
  });

  it("n'utilise jamais DATABASE_URL comme clé de secours", () => {
    const ancien = process.env.DATABASE_URL;
    process.env.DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5432/app_db";
    try {
      // En production, aucune clé de secours : erreur explicite.
      expect(() => secretSession({ NODE_ENV: "production" })).toThrowError(ErreurConfigurationSecurite);
    } finally {
      if (ancien === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = ancien;
    }
  });

  it("en développement, génère une clé aléatoire stable pendant le processus", () => {
    const a = secretSession({ NODE_ENV: "development" });
    const b = secretSession({ NODE_ENV: "development" });
    expect(a.byteLength).toBe(48);
    expect(a).toBe(b); // même processus
    expect(Buffer.from(a).toString("hex")).not.toContain("postgres");
  });
});

describe("options de cookie", () => {
  it("active httpOnly, SameSite=Lax et Secure en HTTPS", () => {
    const options = optionsCookieSession(true, 3600);
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.secure).toBe(true);
    expect(options.path).toBe("/");
    expect(options.maxAge).toBe(3600);
  });

  it("désactive Secure en HTTP local (sinon le cookie ne serait jamais posé)", () => {
    expect(optionsCookieSession(false, 60).secure).toBe(false);
  });
});

describe("détection du protocole", () => {
  it("fait foi avec x-forwarded-proto", () => {
    expect(protocoleHttps("https", "exemple.com", "production")).toBe(true);
    expect(protocoleHttps("http", "localhost:3000", "production")).toBe(false);
  });

  it("est sécurisé par défaut en production si l'en-tête est absent", () => {
    expect(protocoleHttps(null, "dinetech.vercel.app", "production")).toBe(true);
    expect(protocoleHttps(null, "localhost:3000", "production")).toBe(false);
    expect(protocoleHttps(null, "localhost:3000", "development")).toBe(false);
  });

  it("reconnaît les hôtes locaux", () => {
    for (const hote of ["localhost", "localhost:3000", "127.0.0.1:3000", "0.0.0.0", "[::1]:3000"]) {
      expect(estHoteLocal(hote)).toBe(true);
    }
    expect(estHoteLocal("nima.example.app")).toBe(false);
    expect(estHoteLocal(null)).toBe(false);
  });
});
