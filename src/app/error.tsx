"use client";

/** Écran d'erreur global : message simple + bouton « Réessayer ». */
export default function ErreurGlobale({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-12 text-center">
      <div className="carte max-w-md p-8">
        <p className="text-6xl">📶</p>
        <h1 className="mt-4 text-2xl font-extrabold">Petit souci de connexion</h1>
        <p className="mt-2 text-lg text-cacao-doux">
          Le réseau est peut-être faible. Rien n&apos;est perdu : appuyez sur Réessayer.
        </p>
        <button type="button" onClick={reset} className="btn btn-primaire mt-6 w-full">
          🔄 Réessayer
        </button>
      </div>
    </main>
  );
}
