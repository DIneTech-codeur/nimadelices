import Link from "next/link";

export default function PageIntrouvable() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-12 text-center">
      <div className="carte max-w-md p-8">
        <p className="text-6xl">🧭</p>
        <h1 className="mt-4 text-2xl font-extrabold">Page introuvable</h1>
        <p className="mt-2 text-lg text-cacao-doux">
          Ce lien n&apos;existe pas. Si vous êtes au restaurant, rescannez le QR code de votre table.
        </p>
        <Link href="/" className="btn btn-primaire mt-6 w-full">
          Retour à l&apos;accueil
        </Link>
      </div>
    </main>
  );
}
