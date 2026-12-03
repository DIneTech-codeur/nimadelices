/**
 * Page de paiement Mobile Money : /restaurant/[slug]/paiement/[id]?t=jeton
 *  - fournisseur simulé → faux écran de paiement (démo) ;
 *  - vrai fournisseur   → redirection vers sa page de paiement hébergée.
 */
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PaiementSimule } from "@/components/client/PaiementSimule";
import { db } from "@/db";
import { paiements } from "@/db/schema";
import { getRestaurantParSlug } from "@/lib/auth/acces";
import { chargerCommandeClient } from "@/lib/commandes/requetes";
import { paiementEstSimule } from "@/lib/payment";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Paiement Mobile Money" };

type Props = { params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ t?: string | string[] }> };

export default async function PagePaiement({ params, searchParams }: Props) {
  const { slug, id } = await params;
  const { t } = await searchParams;
  const token = typeof t === "string" ? t : "";

  const restaurant = await getRestaurantParSlug(slug);
  if (!restaurant) notFound();

  const commande = await chargerCommandeClient(Number(id), token, restaurant.id);
  if (!commande) notFound();

  const urlSuivi = `/restaurant/${slug}/commande/${commande.id}?t=${encodeURIComponent(token)}`;
  const aPayer =
    commande.modePaiement === "mobile_money" &&
    commande.statut !== "annulee" &&
    (commande.statutPaiement === "mm_en_attente" || commande.statutPaiement === "echoue");
  if (!aPayer || !commande.referencePaiement) redirect(urlSuivi);

  if (!paiementEstSimule()) {
    const [paiement] = await db.select().from(paiements).where(eq(paiements.reference, commande.referencePaiement)).limit(1);
    redirect(paiement?.urlPaiement ?? urlSuivi);
  }

  return (
    <PaiementSimule
      slug={slug}
      commandeId={commande.id}
      numeroCommande={commande.numero}
      token={token}
      reference={commande.referencePaiement}
      montant={commande.total}
      devise={restaurant.devise}
      restaurantNom={restaurant.nom}
      numeroMobileMoney={restaurant.numeroMobileMoney}
    />
  );
}
