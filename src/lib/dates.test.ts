import { describe, expect, it } from "vitest";
import { bornesJour, dateLocaleISO, debutJournee, estDateISOValide, minutesDepuis } from "./dates";

describe("dates (fuseau du Bénin, UTC+1)", () => {
  it("calcule le début de journée en heure locale béninoise", () => {
    // 23h30 UTC le 3 juin = 00h30 le 4 juin au Bénin → la journée commence le 3 juin à 23h UTC.
    const debut = debutJournee(new Date("2024-06-03T23:30:00Z"));
    expect(debut.toISOString()).toBe("2024-06-03T23:00:00.000Z");
    expect(dateLocaleISO(new Date("2024-06-03T23:30:00Z"))).toBe("2024-06-04");
  });

  it("donne des bornes de 24 h pour un jour donné", () => {
    const { debut, fin } = bornesJour("2024-06-04");
    expect(debut.toISOString()).toBe("2024-06-03T23:00:00.000Z");
    expect(fin.getTime() - debut.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it("valide le format de date", () => {
    expect(estDateISOValide("2024-06-04")).toBe(true);
    expect(estDateISOValide("04/06/2024")).toBe(false);
    expect(estDateISOValide("2024-13-45")).toBe(false);
  });

  it("compte les minutes écoulées sans valeur négative", () => {
    const maintenant = Date.parse("2024-06-04T12:10:00Z");
    expect(minutesDepuis("2024-06-04T12:00:00Z", maintenant)).toBe(10);
    expect(minutesDepuis("2024-06-04T12:20:00Z", maintenant)).toBe(0);
  });
});
