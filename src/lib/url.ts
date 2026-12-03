import { headers } from "next/headers";

/**
 * URL publique de l'application (pour les QR codes et les liens de paiement).
 * Priorité : NEXT_PUBLIC_APP_URL > en-têtes de la requête > VERCEL_URL.
 */
export async function getBaseUrl(): Promise<string> {
  const configuree = process.env.NEXT_PUBLIC_APP_URL;
  if (configuree) return configuree.replace(/\/$/, "");

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) {
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
    return `${proto}://${host}`;
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

/** Adresse du QR « commande à distance » d'un restaurant. */
export function urlEmporter(base: string, slug: string): string {
  return `${base}/emporter/${slug}`;
}

export function urlTable(base: string, slug: string, numero: number): string {
  return `${base}/restaurant/${slug}/table/${numero}`;
}
