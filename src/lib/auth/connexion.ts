/**
 * Vérification des identifiants (patron : identifiant + mot de passe ;
 * cuisine et serveur : prénom + code personnel).
 * Partagée par les trois actions de connexion. Les secrets sont comparés avec bcrypt.
 *
 * Compatibilité : pour la cuisine et le serveur, un prénom vide désigne l'ancien
 * compte commun (identifiant « cuisine » ou « serveur »), donc les tablettes qui
 * se connectent avec le code seul continuent de fonctionner.
 * Un compte désactivé (`actif = false`) ne peut plus se connecter.
 */
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs, type Restaurant, type Utilisateur } from "@/db/schema";
import { autoriserRequete } from "@/lib/rate-limit";
import { getRestaurantParSlug, restaurantPourConnexion } from "./acces";
import type { Role } from "./autorisation";
import { verifierSecret } from "./mots-de-passe";

export type ResultatConnexion =
  | { ok: true; utilisateur: Utilisateur; restaurant: Restaurant }
  | { ok: false; message: string };

export async function authentifier(params: {
  role: Role;
  slug: string | null;
  identifiant?: string;
  secret: string;
}): Promise<ResultatConnexion> {
  const cible = (await restaurantPourConnexion(params.slug)).slug;
  if (!cible) return { ok: false, message: "Indiquez l'identifiant de votre restaurant." };

  const restaurant = await getRestaurantParSlug(cible);
  if (!restaurant) return { ok: false, message: "Restaurant introuvable." };

  // Patron : identifiant tel que saisi. Cuisine et serveur : prénom en minuscules, sinon compte commun.
  const identifiant =
    params.role === "patron" ? params.identifiant : params.identifiant?.trim().toLowerCase() || params.role;

  // Anti force brute : 10 essais / minute par restaurant et par espace.
  if (!autoriserRequete(`login:${params.role}:${restaurant.slug}`, 10, 60_000)) {
    return { ok: false, message: "Trop d'essais. Patientez une minute." };
  }

  const [utilisateur] = await db
    .select()
    .from(utilisateurs)
    .where(
      and(
        eq(utilisateurs.restaurantId, restaurant.id),
        eq(utilisateurs.role, params.role),
        eq(utilisateurs.actif, true),
        identifiant ? eq(utilisateurs.identifiant, identifiant) : undefined,
      ),
    )
    .limit(1);

  if (!utilisateur || !(await verifierSecret(params.secret, utilisateur.codeHash))) {
    return {
      ok: false,
      message:
        params.role === "patron" ? "Identifiant ou mot de passe incorrect." : "Prénom ou code incorrect.",
    };
  }
  return { ok: true, utilisateur, restaurant };
}
