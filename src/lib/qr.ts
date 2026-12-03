import QRCode from "qrcode";

const COULEURS = { dark: "#2A1710", light: "#FFFFFF" };

/** QR code en data URL (PNG base64) pour affichage direct dans une balise <img>. */
export function qrDataUrl(texte: string, taille = 320): Promise<string> {
  return QRCode.toDataURL(texte, { width: taille, margin: 1, errorCorrectionLevel: "M", color: COULEURS });
}

/** QR code en PNG binaire (téléchargement). */
export function qrPng(texte: string, taille = 800): Promise<Buffer> {
  return QRCode.toBuffer(texte, { type: "png", width: taille, margin: 2, errorCorrectionLevel: "M", color: COULEURS });
}
