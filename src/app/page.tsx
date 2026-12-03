/** Page d'accueil Nima Délices : commander à emporter, choisir sa table, accès équipe. */
import { asc, eq } from "drizzle-orm";
import { ChefHat, MapPin, Phone, ShieldCheck, ShoppingBag, Smartphone, Utensils } from "lucide-react";
import Link from "next/link";
import { PiedDePage } from "@/components/marque/PiedDePage";
import { db } from "@/db";
import { restaurants } from "@/db/schema";
import { getReglages, lienWhatsAppDineTech } from "@/lib/reglages";

export const dynamic = "force-dynamic";

export default async function PageAccueil() {
  const [restaurant] = await db.select().from(restaurants).where(eq(restaurants.actif, true)).orderBy(asc(restaurants.id)).limit(1);

  if (!restaurant) {
    return (
      <main className="grid min-h-dvh place-items-center px-4 text-center">
        <div className="carte max-w-sm p-8">
          <h1 className="font-display text-2xl font-semibold text-foret-fonce">Nima Délices</h1>
          <p className="mt-2 text-encre-doux">Le restaurant est en cours de configuration. Revenez bientôt.</p>
        </div>
      </main>
    );
  }

  const reglages = await getReglages(restaurant.id);
  const lienTel = reglages.telephone ? `tel:${reglages.telephone.replace(/[^\d+]/g, "")}` : null;

  return (
    <div className="min-h-dvh">
      <header className="entete-foret px-4 pt-8 pb-16 text-center text-white">
        <div className="mx-auto max-w-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo-nima-complet.jpg"
            alt={`Logo ${restaurant.nom}`}
            width={1280}
            height={853}
            className="mx-auto h-auto w-full max-w-[320px] rounded-3xl border-4 border-white/20 bg-beige-clair shadow-eleve"
          />
          {reglages.slogan && <p className="mt-5 text-lg font-semibold text-[#f5b94a]">{reglages.slogan}</p>}
          <div className="mt-7 grid grid-cols-1 gap-3 sm:flex sm:justify-center">
            <Link href={`/emporter/${restaurant.slug}`} className="btn btn-accent btn-grand w-full sm:w-auto">
              <ShoppingBag size={20} className="shrink-0" aria-hidden /> Commander à emporter
            </Link>
            <Link href={`/restaurant/${restaurant.slug}`} className="btn btn-clair btn-grand w-full sm:w-auto">
              <Smartphone size={20} className="shrink-0" aria-hidden /> Je suis sur place
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto -mt-8 max-w-xl px-4 pb-6">
        <section className="carte space-y-3 p-5">
          <h2 className="font-display text-xl font-semibold text-foret-fonce">Nous trouver</h2>
          {reglages.description && <p className="text-encre-doux">{reglages.description}</p>}
          {reglages.adresse && (
            <p className="flex items-start gap-2">
              <MapPin size={18} className="mt-0.5 shrink-0 text-terracotta" aria-hidden /> <span>{reglages.adresse}</span>
            </p>
          )}
          {reglages.telephone && lienTel && (
            <p className="flex items-center gap-2">
              <Phone size={18} className="shrink-0 text-terracotta" aria-hidden />
              <a href={lienTel} className="lien">
                {reglages.telephone}
              </a>
            </p>
          )}
        </section>

        <nav aria-label="Espace équipe" className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-encre-doux">
          <span>Équipe :</span>
          <Link href="/cuisine" className="lien inline-flex items-center gap-1">
            <ChefHat size={15} aria-hidden /> Cuisine
          </Link>
          <Link href="/serveur" className="lien inline-flex items-center gap-1">
            <Utensils size={15} aria-hidden /> Serveur
          </Link>
          <Link href="/admin" className="lien inline-flex items-center gap-1">
            <ShieldCheck size={15} aria-hidden /> Patron
          </Link>
        </nav>
      </main>

      <PiedDePage whatsappLien={lienWhatsAppDineTech(reglages)} />
    </div>
  );
}
