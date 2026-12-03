/**
 * Commande À DISTANCE : /emporter/[slug]
 *
 * Le restaurant affiche son QR « commande à distance » (vitrine, réseaux sociaux,
 * flyers). Le client scanne depuis chez lui, commande, et paie UNIQUEMENT en ligne
 * par Mobile Money - aucun paiement en espèces n'est proposé ni accepté (le serveur
 * refuse aussi une commande à distance en espèces).
 */
import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MenuClient } from "@/components/client/MenuClient";
import { db } from "@/db";
import { categories, plats } from "@/db/schema";
import { getRestaurantParSlug } from "@/lib/auth/acces";
import { horodatage } from "@/lib/dates";
import { urlImage } from "@/lib/images";
import { getReglages, lienWhatsAppDineTech } from "@/lib/reglages";
import type { CategorieClient } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = await getRestaurantParSlug(slug);
  return {
    title: restaurant ? `Commander à emporter · ${restaurant.nom}` : "Commande à distance",
    description: restaurant
      ? `Commandez à distance chez ${restaurant.nom} et payez en ligne par Mobile Money.`
      : "Commande à distance",
  };
}

export default async function PageEmporter({ params }: { params: Params }) {
  const { slug } = await params;
  const restaurant = await getRestaurantParSlug(slug);
  if (!restaurant) notFound();

  const [reglages, listeCategories, listePlats] = await Promise.all([
    getReglages(restaurant.id),
    db.select().from(categories).where(eq(categories.restaurantId, restaurant.id)).orderBy(asc(categories.ordre), asc(categories.id)),
    db.select().from(plats).where(eq(plats.restaurantId, restaurant.id)).orderBy(asc(plats.ordre), asc(plats.id)),
  ]);

  const menu: CategorieClient[] = listeCategories
    .map((c) => ({
      id: c.id,
      nom: c.nom,
      plats: listePlats
        .filter((p) => p.categoryId === c.id)
        .map((p) => ({
          id: p.id,
          nom: p.nom,
          description: p.description,
          prix: p.prix,
          emoji: p.emoji,
          image: urlImage("plat", p.id, p.image),
          disponible: p.disponible,
        })),
    }))
    .filter((c) => c.plats.length > 0);

  const infos = [reglages.adresse, reglages.telephone].filter(Boolean).join(" · ");

  return (
    <MenuClient
      restaurant={{
        slug: restaurant.slug,
        nom: restaurant.nom,
        logo: urlImage("logo", restaurant.id, restaurant.logo),
        slogan: reglages.slogan,
        description: reglages.description,
        devise: restaurant.devise,
      }}
      tableNumero={0}
      distance
      infosRetrait={infos || null}
      categories={menu}
      accepteCash={false}
      accepteMobileMoney
      whatsappLien={lienWhatsAppDineTech(reglages)}
      heureServeur={horodatage()}
    />
  );
}
