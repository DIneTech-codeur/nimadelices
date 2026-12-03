import { ChefHat, ExternalLink, LogOut, Utensils } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { NavAdmin } from "@/components/admin/NavAdmin";
import { PiedDePage } from "@/components/marque/PiedDePage";
import { exigerAdmin } from "@/lib/auth/acces";
import { urlImage } from "@/lib/images";
import { getReglages, lienWhatsAppDineTech } from "@/lib/reglages";
import { deconnexionAdmin } from "../actions";

export const dynamic = "force-dynamic";

export default async function LayoutAdmin({ children }: { children: ReactNode }) {
  // Vérification serveur à chaque requête (chaque page refait aussi l'appel : défense en profondeur).
  const { restaurant } = await exigerAdmin();
  const reglages = await getReglages(restaurant.id);
  const logo = urlImage("logo", restaurant.id, restaurant.logo);

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="entete-foret text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:overflow-y-auto">
        <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3 lg:flex-col lg:items-start lg:gap-5 lg:pt-6 lg:pb-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="h-10 w-10 shrink-0 rounded-full bg-beige-clair object-cover" />
            ) : null}
            <div className="min-w-0 leading-tight">
              <p className="truncate text-base font-semibold">{restaurant.nom}</p>
              <p className="text-xs text-white/65">Espace patron</p>
            </div>
          </div>
        </div>
        <NavAdmin />
        <div className="mt-auto hidden space-y-1 border-t border-white/10 p-4 lg:block">
          <p className="mb-2 text-xs font-semibold tracking-wide text-white/55 uppercase">Autres espaces</p>
          <Link href={`/restaurant/${restaurant.slug}`} target="_blank" className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-white/85 hover:bg-white/10">
            <ExternalLink size={16} aria-hidden /> Espace client
          </Link>
          <Link href="/cuisine" target="_blank" className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-white/85 hover:bg-white/10">
            <ChefHat size={16} aria-hidden /> Espace cuisine
          </Link>
          <Link href="/serveur" target="_blank" className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-white/85 hover:bg-white/10">
            <Utensils size={16} aria-hidden /> Espace serveur
          </Link>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-beige-fonce/60 bg-beige-clair px-3 py-2.5 sm:px-4">
          <div className="ml-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Link href={`/restaurant/${restaurant.slug}`} target="_blank" className="btn btn-doux btn-petit lg:hidden">
              Client
            </Link>
            <Link href="/cuisine" target="_blank" className="btn btn-doux btn-petit lg:hidden">
              Cuisine
            </Link>
            <Link href="/serveur" target="_blank" className="btn btn-doux btn-petit lg:hidden">
              Serveur
            </Link>
            <form action={deconnexionAdmin}>
              <button type="submit" className="btn btn-fantome btn-petit">
                <LogOut size={15} aria-hidden /> <span className="hidden sm:inline">Déconnexion</span>
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-3 py-5 sm:px-5 sm:py-6 lg:px-6">{children}</main>
        <PiedDePage whatsappLien={lienWhatsAppDineTech(reglages)} />
      </div>
    </div>
  );
}
