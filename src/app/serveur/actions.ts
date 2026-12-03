"use server";

/** Actions serveur de l'espace serveur : connexion par code, déconnexion. */
import { redirect } from "next/navigation";
import { authentifier } from "@/lib/auth/connexion";
import { assurerSecretDeSecours } from "@/lib/auth/secret-base";
import { fermerSession, ouvrirSession } from "@/lib/auth/session";
import { ErreurConfigurationSecurite } from "@/lib/auth/secret";

export async function connexionServeur(formData: FormData): Promise<void> {
  // Clé de session de secours (démo/préproduction) si SESSION_SECRET a disparu.
  await assurerSecretDeSecours();
  const slug = String(formData.get("restaurant") ?? "").trim().toLowerCase() || null;
  const echec: (message: string) => never = (message) =>
    redirect(`/serveur?${slug ? `r=${encodeURIComponent(slug)}&` : ""}erreur=${encodeURIComponent(message)}`);

  const secret = String(formData.get("secret") ?? "").trim();
  if (secret.length < 4 || secret.length > 12) echec("Entrez le code serveur (4 chiffres minimum).");

  const resultat = await authentifier({ role: "serveur", slug, secret });
  if (!resultat.ok) echec(resultat.message);

  try {
    await ouvrirSession({
      uid: resultat.utilisateur.id,
      rid: resultat.restaurant.id,
      role: "serveur",
      slug: resultat.restaurant.slug,
    });
  } catch (erreur) {
    if (erreur instanceof ErreurConfigurationSecurite) {
      echec("Connexion indisponible : configuration de sécurité du serveur incomplète (SESSION_SECRET). Contactez l'administrateur.");
    }
    throw erreur;
  }
  redirect("/serveur");
}

export async function deconnexionServeur(): Promise<void> {
  await fermerSession("serveur");
  redirect("/serveur");
}
