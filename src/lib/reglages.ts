/** Accès aux réglages d'un restaurant (créés à la demande avec des valeurs par défaut). */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { reglagesRestaurant, type ReglagesRestaurant } from "@/db/schema";
import { MESSAGE_WHATSAPP_DINETECH, construireLienWhatsApp } from "./whatsapp";

export async function getReglages(restaurantId: number): Promise<ReglagesRestaurant> {
  const [existant] = await db
    .select()
    .from(reglagesRestaurant)
    .where(eq(reglagesRestaurant.restaurantId, restaurantId))
    .limit(1);
  if (existant) return existant;

  await db.insert(reglagesRestaurant).values({ restaurantId }).onConflictDoNothing();
  const [cree] = await db
    .select()
    .from(reglagesRestaurant)
    .where(eq(reglagesRestaurant.restaurantId, restaurantId))
    .limit(1);
  return cree!;
}

/**
 * Lien WhatsApp vers l'équipe DineTech.
 * Priorité : numéro saisi dans Admin → Paramètres, sinon variable DINETECH_WHATSAPP.
 * Renvoie null (bouton masqué) tant qu'aucun numéro valide n'est configuré.
 */
export function lienWhatsAppDineTech(reglages: Pick<ReglagesRestaurant, "whatsappDinetech"> | null): string | null {
  const numero = reglages?.whatsappDinetech || process.env.DINETECH_WHATSAPP || null;
  return construireLienWhatsApp(numero, MESSAGE_WHATSAPP_DINETECH);
}
