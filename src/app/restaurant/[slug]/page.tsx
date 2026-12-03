/** /restaurant/[slug] - choisir une table sans scanner de QR code (démonstration, serveur, client sans appareil photo). */
import { asc, eq } from "drizzle-orm";
import { QrCode } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PiedDePage } from "@/components/marque/PiedDePage";
import { db } from "@/db";
import { tables } from "@/db/schema";
import { getRestaurantParSlug } from "@/lib/auth/acces";
import { urlImage } from "@/lib/images";
import { getReglages, lienWhatsAppDineTech } from "@/lib/reglages";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Choisir une table" };

export default async function PageChoixTable({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await getRestaurantParSlug(slug);
  if (!restaurant) notFound();

  const [liste, reglages] = await Promise.all([
    db.select().from(tables).where(eq(tables.restaurantId, restaurant.id)).orderBy(asc(tables.numero)),
    getReglages(restaurant.id),
  ]);
  const logo = urlImage("logo", restaurant.id, restaurant.logo);

  return (
    <div className="mx-auto min-h-dvh max-w-3xl">
      <header className="entete-foret px-5 pt-7 pb-7 text-center text-white">
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={`Logo ${restaurant.nom}`} width={72} height={72} className="mx-auto h-[72px] w-[72px] rounded-full border-2 border-white/40 bg-beige object-cover" />
        )}
        <h1 className="mt-3 font-display text-3xl font-semibold">{restaurant.nom}</h1>
        {reglages.slogan && <p className="text-sm font-semibold tracking-wide text-[#f0b79c]">{reglages.slogan}</p>}
      </header>

      <main className="px-4 py-6">
        <h2 className="font-display text-2xl font-semibold text-foret-fonce">Choisissez votre table</h2>
        <p className="mt-1 flex items-start gap-2 text-sm text-encre-doux">
          <QrCode size={16} className="mt-0.5 shrink-0" aria-hidden />
          Normalement, vous arrivez directement sur le menu en scannant le QR code posé sur votre table.
        </p>

        {liste.length === 0 ? (
          <p className="carte mt-5 p-8 text-center text-encre-doux">Ce restaurant n&apos;a pas encore de table.</p>
        ) : (
          <ul className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
            {liste.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/restaurant/${slug}/table/${t.numero}`}
                  className="carte flex min-h-24 flex-col items-center justify-center gap-0.5 p-2 text-center transition hover:-translate-y-0.5 hover:border-foret"
                >
                  <span className="text-xs font-semibold tracking-wide text-encre-doux uppercase">Table</span>
                  <span className="font-display text-3xl font-semibold text-foret-fonce">{t.numero}</span>
                  {t.libelle && <span className="text-xs text-encre-doux">{t.libelle}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <PiedDePage whatsappLien={lienWhatsAppDineTech(reglages)} />
    </div>
  );
}
