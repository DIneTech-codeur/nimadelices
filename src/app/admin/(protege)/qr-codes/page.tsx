import { asc, eq } from "drizzle-orm";
import { Download, Printer, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { tables } from "@/db/schema";
import { exigerAdmin } from "@/lib/auth/acces";
import { urlImage } from "@/lib/images";
import { qrDataUrl } from "@/lib/qr";
import { getBaseUrl, urlEmporter, urlTable } from "@/lib/url";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mes QR Codes" };

export default async function PageQrCodes() {
  const { restaurant } = await exigerAdmin();
  const base = await getBaseUrl();
  const liste = await db.select().from(tables).where(eq(tables.restaurantId, restaurant.id)).orderBy(asc(tables.numero));
  const cartes = await Promise.all(
    liste.map(async (t) => ({ ...t, url: urlTable(base, restaurant.slug, t.numero), qr: await qrDataUrl(urlTable(base, restaurant.slug, t.numero), 360) })),
  );
  const logo = urlImage("logo", restaurant.id, restaurant.logo);
  const urlDistance = urlEmporter(base, restaurant.slug);
  const qrDistance = await qrDataUrl(urlDistance, 360);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="titre-page">Mes QR Codes</h1>
          <p className="max-w-xl text-encre-doux">
            Un QR code unique par table. Imprimez-les, plastifiez-les et posez-les sur les tables : le client scanne et le menu
            de sa table s&apos;ouvre.
          </p>
        </div>
        <Link href="/admin/imprimer-qr" target="_blank" className="btn btn-accent btn-grand w-full sm:w-auto">
          <Printer size={20} className="shrink-0" aria-hidden /> Imprimer tous les QR codes
        </Link>
      </div>

      {/* Commande à distance : QR unique du restaurant, paiement en ligne uniquement */}
      <section className="carte mt-6 overflow-hidden border-2 border-terracotta/40">
        <div className="flex flex-wrap items-center gap-3 bg-terracotta px-4 py-3 text-white">
          <ShoppingBag size={20} aria-hidden />
          <p className="font-display text-lg font-semibold">Commande à distance</p>
          <span className="badge bg-white/20 text-white">Mobile Money uniquement</span>
        </div>
        <div className="flex flex-wrap items-center gap-5 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDistance} alt="QR code de commande à distance" width={160} height={160} className="h-40 w-40 rounded-xl border border-beige-fonce" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foret-fonce">Un seul QR pour tous vos clients à distance</p>
            <p className="mt-1 text-sm text-encre-doux">
              Affichez-le sur votre vitrine, vos flyers, WhatsApp ou vos réseaux sociaux : le client scanne, commande et paie
              en ligne par Mobile Money. Aucun paiement en espèces n&apos;est proposé sur ce canal.
            </p>
            <p className="mt-2 max-w-full truncate text-xs text-encre-doux/80" title={urlDistance}>
              {urlDistance}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href="/api/admin/qr/emporter?download=1" download className="btn btn-secondaire btn-petit">
                <Download size={15} aria-hidden /> Télécharger (PNG)
              </a>
              <Link href="/admin/imprimer-qr?emporter=1" target="_blank" className="btn btn-doux btn-petit">
                <Printer size={15} aria-hidden /> Imprimer
              </Link>
              <Link href={`/emporter/${restaurant.slug}`} target="_blank" className="btn btn-doux btn-petit">
                <ShoppingBag size={15} aria-hidden /> Ouvrir
              </Link>
            </div>
          </div>
        </div>
      </section>

      {cartes.length === 0 ? (
        <p className="carte mt-6 p-10 text-center text-encre-doux">
          Aucune table pour l&apos;instant. <Link href="/admin/tables" className="lien">Ajoutez vos tables</Link> pour générer leurs QR codes.
        </p>
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {cartes.map((t) => (
            <li key={t.id} className="carte overflow-hidden">
              <div className="entete-foret flex items-center gap-3 px-4 py-3 text-white">
                {logo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logo} alt="" className="h-9 w-9 shrink-0 rounded-full bg-beige object-cover" />
                )}
                <p className="truncate font-display text-lg font-semibold">{restaurant.nom}</p>
              </div>
              <div className="flex flex-col items-center px-4 pt-4 pb-5 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.qr} alt={`QR code de la table ${t.numero}`} width={200} height={200} className="aspect-square h-auto w-full max-w-[200px] rounded-xl border border-beige-fonce" />
                <p className="mt-3 font-display text-4xl font-semibold text-foret-fonce">Table {t.numero}</p>
                <p className="text-sm text-encre-doux">Scannez pour voir le menu et commander</p>
                <p className="mt-1 max-w-full truncate text-xs text-encre-doux/80" title={t.url}>
                  {t.url}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <a href={`/api/admin/qr/${t.id}?download=1`} download className="btn btn-secondaire btn-petit">
                    <Download size={15} aria-hidden /> Télécharger (PNG)
                  </a>
                  <Link href={`/admin/imprimer-qr?table=${t.id}`} target="_blank" className="btn btn-doux btn-petit">
                    <Printer size={15} aria-hidden /> Imprimer
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
