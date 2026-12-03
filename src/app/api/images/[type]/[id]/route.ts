/**
 * GET /api/images/plat/[id] | /api/images/logo/[id]
 * Sert les photos téléversées (stockées en data URL) avec un cache long :
 * l'URL change (?v=empreinte) dès que la photo est remplacée.
 */
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { plats, restaurants } from "@/db/schema";
import { decoderImageData, validerUrlImage } from "@/lib/images";

export const dynamic = "force-dynamic";

export async function GET(requete: Request, { params }: { params: Promise<{ type: string; id: string }> }) {
  const { type, id } = await params;
  const numero = Number(id);
  if (!Number.isInteger(numero) || numero <= 0) return new Response("Introuvable", { status: 404 });

  let valeur: string | null = null;
  if (type === "plat") {
    const [ligne] = await db
      .select({ image: plats.image })
      .from(plats)
      .innerJoin(restaurants, eq(plats.restaurantId, restaurants.id))
      .where(and(eq(plats.id, numero), eq(restaurants.actif, true)))
      .limit(1);
    valeur = ligne?.image ?? null;
  } else if (type === "logo") {
    const [ligne] = await db
      .select({ logo: restaurants.logo })
      .from(restaurants)
      .where(and(eq(restaurants.id, numero), eq(restaurants.actif, true)))
      .limit(1);
    valeur = ligne?.logo ?? null;
  } else {
    return new Response("Introuvable", { status: 404 });
  }
  if (!valeur) return new Response("Introuvable", { status: 404 });

  const image = decoderImageData(valeur);
  if (!image) {
    // Chemin local ou URL externe : simple redirection.
    return validerUrlImage(valeur)
      ? Response.redirect(new URL(valeur, requete.url).toString(), 307)
      : new Response("Introuvable", { status: 404 });
  }
  return new Response(new Uint8Array(image.octets), {
    headers: { "Content-Type": image.type, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
