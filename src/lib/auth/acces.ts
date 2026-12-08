/**
 * Gardes d'accès côté serveur. À appeler dans chaque page, action ou route
 * protégée : la protection ne repose jamais uniquement sur l'interface.
 *
 * Le restaurant est déduit de la SESSION (cookie signé), jamais d'un paramètre
 * d'URL : un patron ne peut donc pas viser un autre restaurant.
 *
 * En plus de la signature du jeton, on vérifie que l'utilisateur existe
 * TOUJOURS en base, qu'il est actif, avec le même restaurant et le même
 * rôle : un compte supprimé, désactivé ou rétrogradé perd immédiatement son accès.
 */
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { restaurants, utilisateurs, type Restaurant } from "@/db/schema";
import { sessionAutorisee, type Role, type SessionData } from "./autorisation";
import { lireSession } from "./session";

export type Acces = { session: SessionData; restaurant: Restaurant };

/** Restaurant actif par slug (pages publiques). */
export async function getRestaurantParSlug(slug: string): Promise<Restaurant | null> {
  const [restaurant] = await db
    .select()
    .from(restaurants)
    .where(and(eq(restaurants.slug, slug), eq(restaurants.actif, true)))
    .limit(1);
  return restaurant ?? null;
}

async function restaurantActifParId(id: number): Promise<Restaurant | null> {
  const [restaurant] = await db
    .select()
    .from(restaurants)
    .where(and(eq(restaurants.id, id), eq(restaurants.actif, true)))
    .limit(1);
  return restaurant ?? null;
}

/** L'utilisateur de la session existe-t-il encore, avec ce rôle et ce restaurant ? */
async function utilisateurToujoursValide(session: SessionData, role: Role): Promise<boolean> {
  const [utilisateur] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(
      and(
        eq(utilisateurs.id, session.uid),
        eq(utilisateurs.restaurantId, session.rid),
        // Le patron peut ouvrir la cuisine et le serveur : on accepte son rôle d'origine.
        eq(utilisateurs.role, session.role),
        eq(utilisateurs.actif, true),
      ),
    )
    .limit(1);
  return Boolean(utilisateur) && sessionAutorisee(session, session.rid, role);
}

/** Session patron valide, sinon null. */
export async function accesAdmin(): Promise<Acces | null> {
  const session = await lireSession("patron");
  if (!session) return null;
  const restaurant = await restaurantActifParId(session.rid);
  if (!restaurant) return null;
  return (await utilisateurToujoursValide(session, "patron")) ? { session, restaurant } : null;
}

/** Session cuisine OU patron valide (le patron peut ouvrir la cuisine), sinon null. */
export async function accesCuisine(): Promise<Acces | null> {
  for (const role of ["cuisine", "patron"] as const) {
    const session = await lireSession(role);
    if (!session) continue;
    const restaurant = await restaurantActifParId(session.rid);
    if (restaurant && (await utilisateurToujoursValide(session, "cuisine"))) return { session, restaurant };
  }
  return null;
}

/** Session serveur OU patron valide (le patron a aussi les droits serveur), sinon null. */
export async function accesServeur(): Promise<Acces | null> {
  for (const role of ["serveur", "patron"] as const) {
    const session = await lireSession(role);
    if (!session) continue;
    const restaurant = await restaurantActifParId(session.rid);
    if (restaurant && (await utilisateurToujoursValide(session, "serveur"))) return { session, restaurant };
  }
  return null;
}

/** Pour les pages et actions de l'administration : redirige vers la connexion si besoin. */
export async function exigerAdmin(): Promise<Acces> {
  const acces = await accesAdmin();
  if (!acces) redirect("/admin/login");
  return acces;
}

/**
 * Quel restaurant afficher sur un formulaire de connexion ?
 *  - celui demandé par `?r=slug` s'il existe ;
 *  - sinon l'unique restaurant actif (cas d'un seul établissement) ;
 *  - sinon aucun : le formulaire demande l'identifiant du restaurant.
 */
export async function restaurantPourConnexion(slugDemande?: string | null): Promise<{ slug: string | null; nom: string | null; estDemo: boolean }> {
  if (slugDemande) {
    const demande = await getRestaurantParSlug(slugDemande.trim().toLowerCase());
    if (demande) return { slug: demande.slug, nom: demande.nom, estDemo: demande.estDemo };
  }
  const actifs = await db
    .select({ slug: restaurants.slug, nom: restaurants.nom, estDemo: restaurants.estDemo })
    .from(restaurants)
    .where(eq(restaurants.actif, true))
    .limit(2);
  return actifs.length === 1 ? actifs[0]! : { slug: null, nom: null, estDemo: false };
}
