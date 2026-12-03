/**
 * Page imprimable A4 :
 *  - /admin/imprimer-qr           → tous les QR codes (6 par feuille) ;
 *  - /admin/imprimer-qr?table=ID  → un seul QR code, en grand.
 * Hors du layout d'administration pour que seule la feuille s'imprime.
 */
import { and, asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { BoutonImprimer } from "@/components/admin/BoutonImprimer";
import { db } from "@/db";
import { tables } from "@/db/schema";
import { exigerAdmin } from "@/lib/auth/acces";
import { urlImage } from "@/lib/images";
import { qrDataUrl } from "@/lib/qr";
import { getBaseUrl, urlEmporter, urlTable } from "@/lib/url";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Impression des QR codes" };

export default async function PageImpressionQr({ searchParams }: { searchParams: Promise<{ table?: string; emporter?: string }> }) {
  const { table, emporter } = await searchParams;
  const modeDistance = emporter === "1";
  const { restaurant } = await exigerAdmin();
  const base = await getBaseUrl();
  const idTable = Number(table);
  const unique = Number.isInteger(idTable) && idTable > 0;

  if (modeDistance) {
    const url = urlEmporter(base, restaurant.slug);
    const qr = await qrDataUrl(url, 640);
    const logo = urlImage("logo", restaurant.id, restaurant.logo);
    return (
      <div className="mx-auto max-w-[210mm] bg-white p-4 print:p-0">
        <div className="no-print mb-5 flex flex-wrap items-center gap-3 rounded-xl bg-beige p-4">
          <p className="mr-auto text-sm font-semibold">Affiche A4 « commande à distance » - paiement Mobile Money uniquement.</p>
          <Link href="/admin/qr-codes" className="btn btn-doux">← Retour</Link>
          <BoutonImprimer />
        </div>
        <article className="carte-impression mx-auto flex min-h-[250mm] max-w-[150mm] flex-col items-center justify-between rounded-2xl border-[3px] border-terracotta p-8 text-center">
          <div className="flex flex-col items-center gap-3">
            {logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="h-24 w-24 rounded-full object-cover" />
            )}
            <p className="font-display text-4xl font-semibold text-foret-fonce">{restaurant.nom}</p>
            <p className="text-xl font-semibold text-terracotta">Commandez à distance</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code de commande à distance" className="h-[110mm] w-[110mm]" />
          <div>
            <p className="font-display text-4xl font-semibold text-foret-fonce">Scannez et commandez</p>
            <p className="mt-2 text-xl font-semibold text-encre">Paiement en ligne par Mobile Money</p>
            <p className="mt-1 text-sm text-encre-doux break-all">{url}</p>
            <p className="mt-2 text-xs text-encre-doux">Propulsé par DineTech</p>
          </div>
        </article>
      </div>
    );
  }

  const liste = await db
    .select()
    .from(tables)
    .where(and(eq(tables.restaurantId, restaurant.id), unique ? eq(tables.id, idTable) : undefined))
    .orderBy(asc(tables.numero));
  const cartes = await Promise.all(
    liste.map(async (t) => ({ ...t, qr: await qrDataUrl(urlTable(base, restaurant.slug, t.numero), unique ? 640 : 420) })),
  );
  const logo = urlImage("logo", restaurant.id, restaurant.logo);

  return (
    <div className="mx-auto max-w-[210mm] bg-white p-4 print:p-0">
      <div className="no-print mb-5 flex flex-wrap items-center gap-3 rounded-xl bg-beige p-4">
        <p className="mr-auto text-sm font-semibold">
          {unique ? "1 QR code" : `${cartes.length} QR code(s) · 6 par feuille A4`}. Dans la boîte d&apos;impression, choisissez
          « A4 » et désactivez les en-têtes et pieds de page.
        </p>
        <Link href="/admin/qr-codes" className="btn btn-doux">
          ← Retour
        </Link>
        <BoutonImprimer />
      </div>

      {cartes.length === 0 ? (
        <p className="p-10 text-center text-encre-doux">Table introuvable.</p>
      ) : (
        <div className={unique ? "mx-auto max-w-[150mm]" : "grid grid-cols-2 gap-4"}>
          {cartes.map((t) => (
            <article
              key={t.id}
              className={`carte-impression flex flex-col items-center justify-between rounded-2xl border-[3px] border-foret p-4 text-center ${
                unique ? "min-h-[230mm] py-10" : "min-h-[84mm]"
              }`}
            >
              <div className="flex flex-col items-center gap-2">
                {logo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logo} alt="" className={`${unique ? "h-24 w-24" : "h-10 w-10"} rounded-full object-cover`} />
                )}
                <p className={`font-display font-semibold text-foret-fonce ${unique ? "text-4xl" : "text-xl"}`}>{restaurant.nom}</p>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.qr} alt={`QR code table ${t.numero}`} className={unique ? "h-[110mm] w-[110mm]" : "h-[48mm] w-[48mm]"} />
              <div>
                <p className={`leading-none font-display font-semibold text-terracotta ${unique ? "text-8xl" : "text-5xl"}`}>TABLE {t.numero}</p>
                <p className={`mt-2 font-semibold text-encre-doux ${unique ? "text-xl" : "text-xs"}`}>Scannez pour voir le menu et commander</p>
                <p className={`mt-1 text-encre-doux/80 ${unique ? "text-sm" : "text-[9px]"}`}>Propulsé par DineTech</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
