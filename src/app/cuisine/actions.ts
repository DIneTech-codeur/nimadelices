"use server";

/** Actions serveur de l'écran cuisine : connexion par code, déconnexion. */
import { redirect } from "next/navigation";
import { authentifier } from "@/lib/auth/connexion";
import { assurerSecretDeSecours } from "@/lib/auth/secret-base";
import { fermerSession, ouvrirSession } from "@/lib/auth/session";
import { ErreurConfigurationSecurite } from "@/lib/auth/secret";

/** Connexion cuisine : action serveur pure (fonctionne même sans JavaScript côté tablette). */
export async function connexionCuisine(formData: FormData): Promise<void> {
  // Clé de session de secours (démo/préproduction) si SESSION_SECRET a disparu.
  await assurerSecretDeSecours();
  const slug = String(formData.get("restaurant") ?? "").trim().toLowerCase() || null;
  const echec: (message: string) => never = (message) =>
    redirect(`/cuisine?${slug ? `r=${encodeURIComponent(slug)}&` : ""}erreur=${encodeURIComponent(message)}`);

  const secret = String(formData.get("secret") ?? "").trim();
  if (secret.length < 4 || secret.length > 12) echec("Entrez le code (4 chiffres minimum).");

  const resultat = await authentifier({ role: "cuisine", slug, secret });
  if (!resultat.ok) echec(resultat.message);

  try {
    await ouvrirSession({ uid: resultat.utilisateur.id, rid: resultat.restaurant.id, role: "cuisine", slug: resultat.restaurant.slug });
  } catch (erreur) {
    if (erreur instanceof ErreurConfigurationSecurite) {
      echec("Connexion indisponible : configuration de sécurité du serveur incomplète (SESSION_SECRET). Contactez l'administrateur.");
    }
    throw erreur;
  }
  redirect("/cuisine");
}

export async function deconnexionCuisine(): Promise<void> {
  await fermerSession("cuisine");
  redirect("/cuisine");
}
