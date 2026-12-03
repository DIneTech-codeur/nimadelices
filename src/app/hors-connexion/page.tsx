/**
 * Page hors-connexion servie par le Service Worker lorsqu'une page publique
 * n'est pas joignable. Volontairement statique (aucune requête base de données)
 * pour pouvoir être mise en cache.
 *
 * Message clair : aucune commande n'est enregistrée et aucun paiement n'est
 * effectué hors connexion.
 */
import { WifiOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Hors connexion", robots: { index: false } };

export default function PageHorsConnexion() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="carte w-full max-w-md p-6 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ambre-clair text-ambre" aria-hidden>
          <WifiOff size={26} />
        </span>
        <h1 className="mt-4 font-display text-2xl font-semibold text-foret-fonce">Vous êtes hors connexion</h1>
        <p className="mt-2 text-encre-doux">
          Le réseau du restaurant est momentanément indisponible. Vérifiez le WiFi puis réessayez.
        </p>

        <ul className="mt-4 space-y-1.5 rounded-xl bg-beige px-4 py-3 text-left text-sm text-encre">
          <li>• Aucune commande n&apos;a été envoyée tant que la connexion n&apos;est pas rétablie.</li>
          <li>• Aucun paiement n&apos;a été effectué.</li>
          <li>• Votre panier reste conservé sur ce téléphone.</li>
        </ul>

        <Link href="/" className="btn btn-primaire mt-5 w-full">
          Réessayer
        </Link>
      </div>
    </main>
  );
}
