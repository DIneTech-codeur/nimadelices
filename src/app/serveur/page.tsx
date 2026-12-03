/**
 * Espace serveur de salle : /serveur - protégé par le code serveur (session httpOnly).
 * Le serveur voit les plats prêts, les apporte à la table, marque « Servie »
 * et encaisse les paiements en cash.
 */
import type { Metadata } from "next";
import { EcranServeur } from "@/components/serveur/EcranServeur";
import { FormulaireAcces } from "@/components/ui/FormulaireAcces";
import { accesServeur, restaurantPourConnexion } from "@/lib/auth/acces";
import { listerCommandesCuisine } from "@/lib/commandes/requetes";
import { horodatage } from "@/lib/dates";
import { connexionServeur, deconnexionServeur } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Espace serveur en salle" };

type Props = { searchParams: Promise<{ r?: string; erreur?: string }> };

export default async function PageServeur({ searchParams }: Props) {
  const { r, erreur } = await searchParams;
  const acces = await accesServeur();

  if (!acces) {
    const restaurant = await restaurantPourConnexion(typeof r === "string" ? r : null);
    return (
      <FormulaireAcces
        role="serveur"
        action={connexionServeur}
        erreur={typeof erreur === "string" ? erreur : undefined}
        restaurant={restaurant}
      />
    );
  }

  const initiales = await listerCommandesCuisine(acces.restaurant.id);
  return (
    <EcranServeur
      slug={acces.restaurant.slug}
      restaurantNom={acces.restaurant.nom}
      devise={acces.restaurant.devise}
      initiales={initiales}
      heureServeur={horodatage()}
      estPatron={acces.session.role === "patron"}
      actionDeconnexion={deconnexionServeur}
    />
  );
}
