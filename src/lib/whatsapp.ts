/**
 * Lien WhatsApp « click-to-chat » construit à partir du numéro configuré.
 * Aucun numéro n'est jamais inventé : sans numéro valide, aucun lien n'est produit
 * et le bouton n'est pas affiché.
 */

/** Ne garde que les chiffres (indicatif pays inclus, ex. « 22901970000… »). */
export function normaliserNumeroWhatsApp(brut: string | null | undefined): string | null {
  if (!brut) return null;
  let chiffres = brut.replace(/\D/g, "");
  if (chiffres.startsWith("00")) chiffres = chiffres.slice(2);
  return chiffres.length >= 8 && chiffres.length <= 15 ? chiffres : null;
}

export function construireLienWhatsApp(numero: string | null | undefined, message?: string): string | null {
  const n = normaliserNumeroWhatsApp(numero);
  if (!n) return null;
  return `https://wa.me/${n}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export const MESSAGE_WHATSAPP_DINETECH =
  "Bonjour DineTech, je souhaite en savoir plus sur votre solution de commande par QR code pour mon restaurant.";
