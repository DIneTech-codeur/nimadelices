import { and, asc, eq, inArray } from "drizzle-orm";
import { Download, ExternalLink, Plus, Printer, QrCode, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActualisationAuto } from "@/components/ui/ActualisationAuto";
import { BoutonConfirmer } from "@/components/ui/BoutonConfirmer";
import { Message } from "@/components/ui/Message";
import { db } from "@/db";
import { commandes, tables } from "@/db/schema";
import { exigerAdmin } from "@/lib/auth/acces";
import { pluriel } from "@/lib/format";
import { LIBELLES_ETAT_TABLE, etatDesTables, type EtatTable } from "@/lib/tables/etat";
import { creerTable, supprimerTable } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tables" };

type Props = { searchParams: Promise<{ ok?: string; erreur?: string }> };

const STYLE_ETAT: Record<EtatTable, string> = {
  libre: "bg-menthe-clair text-foret",
  en_cours: "bg-terracotta-clair text-terracotta-fonce",
  a_servir: "bg-ambre-clair text-ambre",
};

export default async function PageTables({ searchParams }: Props) {
  const { ok, erreur } = await searchParams;
  const { restaurant } = await exigerAdmin();

  const [liste, actives] = await Promise.all([
    db.select().from(tables).where(eq(tables.restaurantId, restaurant.id)).orderBy(asc(tables.numero)),
    db
      .select({ tableNumero: commandes.tableNumero, statut: commandes.statut })
      .from(commandes)
      .where(and(eq(commandes.restaurantId, restaurant.id), inArray(commandes.statut, ["nouvelle", "en_preparation", "prete"]))),
  ]);
  const etats = etatDesTables(liste.map((t) => t.numero), actives);
  const prochainNumero = (liste.at(-1)?.numero ?? 0) + 1;

  return (
    <>
      <ActualisationAuto intervalleMs={8000} />
      <Message ok={ok} erreur={erreur} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="titre-page">Tables</h1>
          <p className="text-encre-doux">{pluriel(liste.length, "table")} · l&apos;état se met à jour en direct.</p>
        </div>
        <Link href="/admin/qr-codes" className="btn btn-primaire">
          <QrCode size={18} aria-hidden /> Mes QR Codes
        </Link>
      </div>

      <form action={creerTable} className="carte mt-5 grid grid-cols-1 gap-3 p-4 sm:flex sm:flex-wrap sm:items-end">
        <label className="sm:w-28">
          <span className="etiquette">Numéro</span>
          <input name="numero" type="number" min={1} max={9999} required defaultValue={prochainNumero} className="champ" />
        </label>
        <label className="min-w-0 flex-1">
          <span className="etiquette">Libellé (facultatif)</span>
          <input name="libelle" maxLength={40} className="champ" placeholder="Ex : Terrasse" />
        </label>
        <button type="submit" className="btn btn-primaire w-full sm:w-auto">
          <Plus size={18} aria-hidden /> Ajouter la table
        </button>
      </form>

      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {liste.map((table) => {
          const { etat, nb } = etats.get(table.numero) ?? { etat: "libre" as const, nb: 0 };
          return (
            <li key={table.id} className="carte flex flex-col items-center p-4 text-center">
              <div className="flex w-full flex-wrap items-center justify-between gap-1.5">
                <span className="font-display text-xl font-semibold whitespace-nowrap text-foret-fonce">Table {table.numero}</span>
                <span className={`badge ${STYLE_ETAT[etat]}`}>
                  {LIBELLES_ETAT_TABLE[etat]}
                  {nb > 0 ? ` (${nb})` : ""}
                </span>
              </div>
              {table.libelle && <p className="mt-0.5 w-full text-left text-sm text-encre-doux">{table.libelle}</p>}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/admin/qr/${table.id}`} alt={`QR code de la table ${table.numero}`} width={150} height={150} className="my-3 aspect-square h-auto w-full max-w-[150px] rounded-lg border border-beige-fonce" loading="lazy" />
              <div className="flex flex-wrap justify-center gap-2">
                <a href={`/api/admin/qr/${table.id}?download=1`} download className="btn btn-secondaire btn-petit">
                  <Download size={15} aria-hidden /> PNG
                </a>
                <Link href={`/admin/imprimer-qr?table=${table.id}`} target="_blank" className="btn btn-doux btn-petit">
                  <Printer size={15} aria-hidden /> Imprimer
                </Link>
                <Link href={`/restaurant/${restaurant.slug}/table/${table.numero}`} target="_blank" className="btn btn-doux btn-petit">
                  <ExternalLink size={15} aria-hidden /> Ouvrir
                </Link>
                <form action={supprimerTable}>
                  <input type="hidden" name="id" value={table.id} />
                  <BoutonConfirmer message={`Supprimer la table ${table.numero} ? Son QR code ne fonctionnera plus.`} className="btn btn-fantome btn-petit text-rouge" >
                    <Trash2 size={15} aria-hidden />
                    <span className="sr-only">Supprimer la table {table.numero}</span>
                  </BoutonConfirmer>
                </form>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
