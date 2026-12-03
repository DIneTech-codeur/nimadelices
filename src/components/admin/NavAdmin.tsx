"use client";

import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  QrCode,
  Settings,
  Table2,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LIENS = [
  { href: "/admin", libelle: "Tableau de bord", Icone: LayoutDashboard },
  { href: "/admin/commandes", libelle: "Commandes", Icone: ClipboardList },
  { href: "/admin/menu", libelle: "Menu", Icone: UtensilsCrossed },
  { href: "/admin/tables", libelle: "Tables", Icone: Table2 },
  { href: "/admin/qr-codes", libelle: "Mes QR Codes", Icone: QrCode },
  { href: "/admin/statistiques", libelle: "Statistiques", Icone: BarChart3 },
  { href: "/admin/parametres", libelle: "Paramètres", Icone: Settings },
];

/** Navigation de l'administration : barre latérale sur ordinateur, défilement horizontal sur mobile. */
export function NavAdmin() {
  const chemin = usePathname();
  return (
    <nav aria-label="Administration" className="defilement-x flex gap-1.5 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:px-4 lg:pb-0">
      {LIENS.map(({ href, libelle, Icone }) => {
        const actif = href === "/admin" ? chemin === "/admin" : chemin.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={actif ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap transition ${
              actif ? "bg-beige-clair text-foret-fonce shadow-sm" : "text-white/85 hover:bg-white/12 hover:text-white"
            }`}
          >
            <Icone size={18} aria-hidden /> {libelle}
          </Link>
        );
      })}
    </nav>
  );
}
