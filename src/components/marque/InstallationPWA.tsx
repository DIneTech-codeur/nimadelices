"use client";

/**
 * Proposition d'installation de l'application (PWA) - RÉSERVÉE À L'ÉQUIPE.
 *
 * N'apparaît QUE sur les espaces du restaurant : accueil DineTech, cuisine,
 * serveur et administration.
 *
 * Elle est absente de TOUS les espaces clients :
 *  - `/restaurant/…` (QR de table, commande sur place) ;
 *  - `/emporter/…`   (QR de commande à distance).
 * Le client qui scanne un QR ne doit jamais se voir proposer d'installer quoi
 * que ce soit : il commande et c'est tout.
 */
import { Download, Smartphone } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

type AvantInstall = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Espace réservé à l'équipe (accueil, cuisine, serveur, administration). */
function estEspaceEquipe(pathname: string): boolean {
  return ["/admin", "/cuisine", "/serveur"].some((p) => pathname === p || pathname.startsWith(`${p}/`)) || pathname === "/";
}

/** Espace client : sur place OU à distance. */
function estEspaceClient(pathname: string): boolean {
  return pathname.startsWith("/restaurant/") || pathname.startsWith("/emporter/");
}

function estEnModeApplication(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

const abonneVide = () => () => {};

export function InstallationPWA() {
  const [evenement, setEvenement] = useState<AvantInstall | null>(null);
  const [rejetee, setRejetee] = useState(false);
  const standalone = useSyncExternalStore(abonneVide, estEnModeApplication, () => false);
  const espaceEquipe = useSyncExternalStore(abonneVide, () => estEspaceEquipe(window.location.pathname), () => false);

  useEffect(() => {
    // Espace client : on ne capte RIEN (aucune bannière, aucun service worker à proposer).
    if (estEspaceClient(window.location.pathname)) return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const surInstall = (e: Event) => {
      e.preventDefault();
      setEvenement(e as AvantInstall);
    };
    const surInstallee = () => setRejetee(true);

    window.addEventListener("beforeinstallprompt", surInstall);
    window.addEventListener("appinstalled", surInstallee);
    return () => {
      window.removeEventListener("beforeinstallprompt", surInstall);
      window.removeEventListener("appinstalled", surInstallee);
    };
  }, []);

  async function installer() {
    if (!evenement) return;
    await evenement.prompt();
    await evenement.userChoice;
    setRejetee(true);
    setEvenement(null);
  }

  if (!espaceEquipe || standalone || rejetee || !evenement) return null;

  return (
    <div
      className="no-print fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:max-w-xs"
      role="region"
      aria-label="Installer l'application"
    >
      <div className="carte flex flex-wrap items-center gap-3 border-foret/30 p-3.5 shadow-[var(--shadow-eleve)]">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-foret-clair text-foret" aria-hidden>
          <Smartphone size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-tight font-semibold text-foret-fonce">Installer Nima Délices</p>
          <p className="text-xs text-encre-doux">App de l&apos;équipe (cuisine, serveur, patron)</p>
        </div>
        <button type="button" onClick={installer} className="btn btn-primaire btn-petit">
          <Download size={15} aria-hidden /> Installer
        </button>
        <button
          type="button"
          onClick={() => setRejetee(true)}
          className="btn btn-fantome btn-petit"
          aria-label="Fermer la proposition d'installation"
        >
          Plus tard
        </button>
      </div>
    </div>
  );
}
