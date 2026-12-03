import { describe, expect, it } from "vitest";
import { IMAGE_DATA_MAX, decoderImageData, empreinte, urlImage, validerImageData, validerUrlImage } from "./images";

const PETIT_JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/";

describe("images", () => {
  it("accepte une data URL d'image bien formée", () => {
    expect(validerImageData(PETIT_JPEG)).toBe(true);
    expect(decoderImageData(PETIT_JPEG)?.type).toBe("image/jpeg");
    expect(decoderImageData(PETIT_JPEG)?.octets[0]).toBe(0xff);
  });

  it("refuse les types dangereux, les données mal formées et les images trop lourdes", () => {
    expect(validerImageData("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")).toBe(false);
    expect(validerImageData("data:text/html;base64,PGgxPg==")).toBe(false);
    expect(validerImageData("javascript:alert(1)")).toBe(false);
    expect(validerImageData("data:image/jpeg;base64,pas du base64 !")).toBe(false);
    expect(validerImageData(`data:image/jpeg;base64,${"A".repeat(IMAGE_DATA_MAX)}`)).toBe(false);
  });

  it("valide les chemins locaux et URL http(s) seulement", () => {
    expect(validerUrlImage("/images/menu/poulet.jpg")).toBe(true);
    expect(validerUrlImage("https://exemple.com/photo.jpg")).toBe(true);
    expect(validerUrlImage("/images/../secret.txt")).toBe(false);
    expect(validerUrlImage("/etc/passwd")).toBe(false);
    expect(validerUrlImage("javascript:alert(1)")).toBe(false);
    expect(validerUrlImage("data:text/html,<script>")).toBe(false);
  });

  it("choisit l'URL publique selon la nature de la valeur stockée", () => {
    expect(urlImage("plat", 3, null)).toBeNull();
    expect(urlImage("plat", 3, "/images/menu/riz.jpg")).toBe("/images/menu/riz.jpg");
    expect(urlImage("plat", 3, PETIT_JPEG)).toBe(`/api/images/plat/3?v=${empreinte(PETIT_JPEG)}`);
    expect(urlImage("logo", 9, PETIT_JPEG)).toMatch(/^\/api\/images\/logo\/9\?v=/);
  });

  it("change d'empreinte quand la photo change (cache invalidé)", () => {
    expect(empreinte("a")).toBe(empreinte("a"));
    expect(empreinte("a")).not.toBe(empreinte("b"));
  });
});
