import { describe, expect, it } from "vitest";
import { creerLimiteur } from "./rate-limit";

describe("limiteur de débit", () => {
  it("autorise jusqu'à la limite puis bloque dans la fenêtre", () => {
    const autoriser = creerLimiteur();
    const t0 = 1_000_000;
    expect(autoriser("ip:1", 3, 60_000, t0)).toBe(true);
    expect(autoriser("ip:1", 3, 60_000, t0 + 1)).toBe(true);
    expect(autoriser("ip:1", 3, 60_000, t0 + 2)).toBe(true);
    expect(autoriser("ip:1", 3, 60_000, t0 + 3)).toBe(false);
  });

  it("libère après la fenêtre glissante", () => {
    const autoriser = creerLimiteur();
    const t0 = 0;
    autoriser("table:5", 1, 1000, t0);
    expect(autoriser("table:5", 1, 1000, t0 + 500)).toBe(false);
    expect(autoriser("table:5", 1, 1000, t0 + 1001)).toBe(true);
  });

  it("isole les clés entre elles", () => {
    const autoriser = creerLimiteur();
    expect(autoriser("a", 1, 1000, 0)).toBe(true);
    expect(autoriser("b", 1, 1000, 0)).toBe(true);
    expect(autoriser("a", 1, 1000, 1)).toBe(false);
  });
});
