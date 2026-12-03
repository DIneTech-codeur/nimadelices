/** Écran cuisine : /cuisine - protégé par un code simple (session httpOnly). Le restaurant vient de la session. */
import type { Metadata } from "next";
import { EcranCuisine } from "@/components/cuisine/EcranCuisine";
import { FormulaireAcces } from "@/components/ui/FormulaireAcces";
import { accesCuisine, restaurantPourConnexion } from "@/lib/auth/acces";
import { listerCommandesCuisine } from "@/lib/commandes/requetes";
import { horodatage } from "@/lib/dates";
import { connexionCuisine, deconnexionCuisine } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Écran cuisine" };

type Props = { searchParams: Promise<{ r?: string; erreur?: string }> };

export default async function PageCuisine({ searchParams }: Props) {
  const { r, erreur } = await searchParams;
  const acces = await accesCuisine();

  if (!acces) {
    const restaurant = await restaurantPourConnexion(typeof r === "string" ? r : null);
    return (
      <FormulaireAcces
        role="cuisine"
        action={connexionCuisine}
        erreur={typeof erreur === "string" ? erreur : undefined}
        restaurant={restaurant}
      />
    );
  }

  const initiales = await listerCommandesCuisine(acces.restaurant.id);
  return (
    <EcranCuisine
      slug={acces.restaurant.slug}
      restaurantNom={acces.restaurant.nom}
      devise={acces.restaurant.devise}
      initiales={initiales}
      heureServeur={horodatage()}
      estPatron={acces.session.role === "patron"}
      actionDeconnexion={deconnexionCuisine}
    />
  );
}
