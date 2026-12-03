import type { Metadata } from "next";
import type { ReactNode } from "react";

/**
 * Espace « commande à distance » : comme l'espace client sur place, AUCUNE
 * proposition d'installation de l'application. Le client qui scanne ce QR doit
 * simplement voir le menu : ni manifeste PWA, ni bannière, ni mode « application ».
 */
export const metadata: Metadata = {
  manifest: null,
  appleWebApp: { capable: false },
};

export default function LayoutEmporter({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
