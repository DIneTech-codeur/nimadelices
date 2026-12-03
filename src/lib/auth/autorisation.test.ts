import { describe, expect, it } from "vitest";
import { sessionAutorisee, type SessionData } from "./autorisation";

const patronA: SessionData = { uid: 1, rid: 1, role: "patron", slug: "resto-a" };
const cuisineA: SessionData = { uid: 2, rid: 1, role: "cuisine", slug: "resto-a" };
const serveurA: SessionData = { uid: 4, rid: 1, role: "serveur", slug: "resto-a" };
const patronB: SessionData = { uid: 3, rid: 2, role: "patron", slug: "resto-b" };

describe("isolation entre restaurants (sessions)", () => {
  it("un restaurant ne voit jamais les données d'un autre", () => {
    expect(sessionAutorisee(patronA, 2, "patron")).toBe(false);
    expect(sessionAutorisee(patronA, 2, "cuisine")).toBe(false);
    expect(sessionAutorisee(patronB, 1, "patron")).toBe(false);
    expect(sessionAutorisee(cuisineA, 2, "cuisine")).toBe(false);
  });

  it("une session ouvre l'accès à son propre restaurant", () => {
    expect(sessionAutorisee(patronA, 1, "patron")).toBe(true);
    expect(sessionAutorisee(cuisineA, 1, "cuisine")).toBe(true);
  });

  it("le patron a accès à la cuisine et au serveur, mais pas l'inverse", () => {
    expect(sessionAutorisee(patronA, 1, "cuisine")).toBe(true);
    expect(sessionAutorisee(patronA, 1, "serveur")).toBe(true);
    expect(sessionAutorisee(cuisineA, 1, "patron")).toBe(false);
    expect(sessionAutorisee(cuisineA, 1, "serveur")).toBe(false);
    expect(sessionAutorisee(serveurA, 1, "patron")).toBe(false);
    expect(sessionAutorisee(serveurA, 1, "cuisine")).toBe(false);
    expect(sessionAutorisee(serveurA, 1, "serveur")).toBe(true);
  });

  it("sans session, rien n'est autorisé", () => {
    expect(sessionAutorisee(null, 1, "cuisine")).toBe(false);
    expect(sessionAutorisee(undefined, 1, "patron")).toBe(false);
  });
});
