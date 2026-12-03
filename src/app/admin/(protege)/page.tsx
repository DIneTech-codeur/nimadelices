import type { Metadata } from "next";
import { VueStatistiques } from "@/components/admin/VueStatistiques";
import { ActualisationAuto } from "@/components/ui/ActualisationAuto";
import { exigerAdmin } from "@/lib/auth/acces";
import { dernieresCommandes } from "@/lib/commandes/requetes";
import { dateLocaleISO, formatDateLongue } from "@/lib/dates";
import { getReglages } from "@/lib/reglages";
import { lireParamsStats, type ParamsStats } from "@/lib/stats/params";
import { chargerStatistiques } from "@/lib/stats/requetes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tableau de bord" };

export default async function PageTableauDeBord({ searchParams }: { searchParams: Promise<ParamsStats> }) {
  const { restaurant } = await exigerAdmin();
  const reglages = await getReglages(restaurant.id);
  const { periode, inclureDemo } = lireParamsStats(await searchParams, reglages.demoActive);

  const [stats, dernieres] = await Promise.all([
    chargerStatistiques(restaurant.id, periode, inclureDemo, 5),
    dernieresCommandes(restaurant.id, 6, inclureDemo),
  ]);

  return (
    <>
      <ActualisationAuto intervalleMs={8000} />
      <div className="mb-5">
        <h1 className="titre-page">Tableau de bord</h1>
        <p className="text-encre-doux first-letter:uppercase">{formatDateLongue(dateLocaleISO())}</p>
      </div>
      <VueStatistiques
        devise={restaurant.devise}
        periode={periode}
        stats={stats}
        base="/admin"
        complet={false}
        inclureDemo={inclureDemo}
        demoActive={reglages.demoActive}
        dernieres={dernieres}
      />
    </>
  );
}
