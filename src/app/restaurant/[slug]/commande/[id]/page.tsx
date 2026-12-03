/** Suivi d'une commande : /restaurant/[slug]/commande/[id]?t=jeton */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SuiviCommande } from "@/components/client/SuiviCommande";
import { getRestaurantParSlug } from "@/lib/auth/acces";
import { chargerCommandeClient } from "@/lib/commandes/requetes";
import { vueSuiviClient } from "@/lib/commandes/suivi-client";
import { horodatage } from "@/lib/dates";
import { urlImage } from "@/lib/images";
import { getReglages, lienWhatsAppDineTech } from "@/lib/reglages";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Suivi de votre commande" };

type Props = { params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ t?: string | string[] }> };

export default async function PageSuivi({ params, searchParams }: Props) {
  const { slug, id } = await params;
  const { t } = await searchParams;
  const token = typeof t === "string" ? t : "";

  const restaurant = await getRestaurantParSlug(slug);
  if (!restaurant) notFound();

  const commande = await chargerCommandeClient(Number(id), token, restaurant.id);
  if (!commande) notFound();
  const reglages = await getReglages(restaurant.id);

  return (
    <SuiviCommande
      slug={restaurant.slug}
      restaurantNom={restaurant.nom}
      logo={urlImage("logo", restaurant.id, restaurant.logo)}
      devise={restaurant.devise}
      token={token}
      initiale={vueSuiviClient(commande, horodatage())}
      whatsappLien={lienWhatsAppDineTech(reglages)}
    />
  );
}
