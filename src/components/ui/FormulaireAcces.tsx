import { ChefHat, ShieldCheck, Utensils } from "lucide-react";
import Link from "next/link";
import { LogoNima } from "@/components/marque/LogoNima";

type Props = {
  role: "patron" | "cuisine" | "serveur";
  /** Action serveur : la connexion fonctionne même sans JavaScript côté navigateur. */
  action: (formData: FormData) => Promise<void>;
  erreur?: string;
  restaurant: { slug: string | null; nom: string | null };
};

export function FormulaireAcces({ role, action, erreur, restaurant }: Props) {
  const Icone = role === "patron" ? ShieldCheck : role === "cuisine" ? ChefHat : Utensils;
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <LogoNima />
        </div>
        <form action={action} className="carte anim-entree p-6">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-foret-clair text-foret">
            <Icone size={24} aria-hidden />
          </span>
          <h1 className="mt-4 font-display text-2xl font-semibold text-foret-fonce">
            {role === "patron" ? "Espace patron" : role === "cuisine" ? "Écran cuisine" : "Espace serveur"}
          </h1>
          <p className="text-encre-doux">{restaurant.nom ?? "Connectez-vous à votre restaurant"}</p>

          {restaurant.slug ? (
            <input type="hidden" name="restaurant" value={restaurant.slug} />
          ) : (
            <label className="mt-5 block">
              <span className="etiquette">Identifiant du restaurant</span>
              <input name="restaurant" required className="champ" placeholder="ex : nima-delices" autoCapitalize="none" />
            </label>
          )}

          {role === "patron" ? (
            <>
              <label className="mt-5 block">
                <span className="etiquette">Identifiant</span>
                <input name="identifiant" autoComplete="username" required className="champ" autoFocus />
              </label>
              <label className="mt-4 block">
                <span className="etiquette">Mot de passe</span>
                <input name="secret" type="password" autoComplete="current-password" required className="champ" />
              </label>
            </>
          ) : (
            <>
              <label className="mt-5 block">
                <span className="etiquette">Prénom</span>
                <input
                  name="prenom"
                  autoComplete="username"
                  autoCapitalize="none"
                  maxLength={30}
                  className="champ"
                  placeholder="ex : Awa"
                  autoFocus
                />
              </label>
              <label className="mt-4 block">
                <span className="etiquette">Code d&apos;accès</span>
                <input
                  name="secret"
                  type="password"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  minLength={4}
                  maxLength={12}
                  className="champ text-center text-2xl tracking-[0.5em]"
                  placeholder="••••"
                />
              </label>
            </>
          )}

          {erreur && (
            <p className="mt-4 rounded-xl bg-rouge-clair px-3 py-2 text-sm font-semibold text-rouge" role="alert">
              {erreur}
            </p>
          )}

          <button type="submit" className="btn btn-primaire btn-grand mt-5 w-full">
            {role === "patron" ? "Se connecter" : role === "cuisine" ? "Entrer en cuisine" : "Accéder à l'espace serveur"}
          </button>
        </form>
        <Link href="/" className="lien mt-5 block text-center text-sm">
          ← Retour à l&apos;accueil
        </Link>
      </div>
    </main>
  );
}
