import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormulaireAcces } from "@/components/ui/FormulaireAcces";
import { accesAdmin, restaurantPourConnexion } from "@/lib/auth/acces";
import { connexionAdmin } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Connexion · Espace patron" };

type Props = { searchParams: Promise<{ r?: string; erreur?: string }> };

export default async function PageConnexionAdmin({ searchParams }: Props) {
  const { r, erreur } = await searchParams;
  if (await accesAdmin()) redirect("/admin");
  const restaurant = await restaurantPourConnexion(typeof r === "string" ? r : null);

  return (
    <FormulaireAcces
      role="patron"
      action={connexionAdmin}
      erreur={typeof erreur === "string" ? erreur : undefined}
      restaurant={restaurant}
    />
  );
}
