/**
 * Photos des plats et logos.
 *
 * Trois formes possibles dans la base :
 *  - un chemin local          « /images/menu/poulet-braise.jpg »
 *  - une URL externe          « https://… »
 *  - une photo téléversée par le patron, redimensionnée dans son navigateur
 *    et stockée en « data URL » (JPEG/PNG/WebP). Elle est servie par
 *    /api/images/[type]/[id] avec un cache long (voir cette route).
 */

/** Taille maximale d'une data URL acceptée (~300 Ko d'image). */
export const IMAGE_DATA_MAX = 420_000;

const MOTIF_DATA = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

export function estImageData(valeur: string | null | undefined): valeur is string {
  return typeof valeur === "string" && valeur.startsWith("data:image/");
}

/** Vrai si la data URL est bien formée et d'une taille raisonnable. */
export function validerImageData(valeur: string): boolean {
  return valeur.length <= IMAGE_DATA_MAX && MOTIF_DATA.test(valeur);
}

/** Vrai pour un chemin local ou une URL http(s) (les autres schémas sont refusés). */
export function validerUrlImage(valeur: string): boolean {
  if (valeur.length > 500) return false;
  if (valeur.startsWith("/images/") && !valeur.includes("..")) return true;
  try {
    const url = new URL(valeur);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function decoderImageData(valeur: string): { type: string; octets: Buffer } | null {
  const m = MOTIF_DATA.exec(valeur);
  if (!m) return null;
  return { type: m[1]!, octets: Buffer.from(m[2]!, "base64") };
}

/** Empreinte courte pour invalider le cache navigateur quand la photo change. */
export function empreinte(texte: string): string {
  let h = 5381;
  for (let i = 0; i < texte.length; i++) h = ((h << 5) + h + texte.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** URL publique utilisable dans une balise <img>. */
export function urlImage(type: "plat" | "logo", id: number, valeur: string | null | undefined): string | null {
  if (!valeur) return null;
  if (estImageData(valeur)) return `/api/images/${type}/${id}?v=${empreinte(valeur)}`;
  return valeur;
}
