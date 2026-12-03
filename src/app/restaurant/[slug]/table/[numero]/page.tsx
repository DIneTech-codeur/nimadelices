/** URL scannée par le client : /restaurant/[slug]/table/[numero] */
import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MenuClient } from "@/components/client/MenuClient";
import { db } from "@/db";
import { categories, plats, tables } from "@/db/schema";
import { getRestaurantParSlug } from "@/lib/auth/acces";
import { horodatage } from "@/lib/dates";
import { urlImage } from "@/lib/images";
import { getReglages, lienWhatsAppDineTech } from "@/lib/reglages";
import type { CategorieClient } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string; numero: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { numero } = await params;
  return { title: `Table ${numero} · Menu` };
}

export default async function PageTable({ params }: { params: Params }) {
  const { slug, numero } = await params;
  const numeroTable = Number(numero);
  if (!Number.isInteger(numeroTable) || numeroTable <= 0) notFound();

  const restaurant = await getRestaurantParSlug(slug);
  if (!restaurant) notFound();

  const [tableTrouvee, reglages, listeCategories, listePlats] = await Promise.all([
    db.select().from(tables).where(eq(tables.restaurantId, restaurant.id)),
    getReglages(restaurant.id),
    db.select().from(categories).where(eq(categories.restaurantId, restaurant.id)).orderBy(asc(categories.ordre), asc(categories.id)),
    db.select().from(plats).where(eq(plats.restaurantId, restaurant.id)).orderBy(asc(plats.ordre), asc(plats.id)),
  ]);
  const table = tableTrouvee.find((t) => t.numero === numeroTable);
  if (!table) notFound();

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
      tableNumero={table.numero}
      categories={menu}
      accepteCash={reglages.accepteCash}
      accepteMobileMoney={reglages.accepteMobileMoney}
      whatsappLien={lienWhatsAppDineTech(reglages)}
      heureServeur={horodatage()}
    />
  );
}
