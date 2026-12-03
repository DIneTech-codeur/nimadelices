import type { Metadata } from "next";
import { VueStatistiques } from "@/components/admin/VueStatistiques";
import { ActualisationAuto } from "@/components/ui/ActualisationAuto";
import { exigerAdmin } from "@/lib/auth/acces";
import { getReglages } from "@/lib/reglages";
import { lireParamsStats, type ParamsStats } from "@/lib/stats/params";
import { chargerStatistiques } from "@/lib/stats/requetes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Statistiques" };

export default async function PageStatistiques({ searchParams }: { searchParams: Promise<ParamsStats> }) {
  const { restaurant } = await exigerAdmin();
  const reglages = await getReglages(restaurant.id);
  const { periode, inclureDemo } = lireParamsStats(await searchParams, reglages.demoActive);
  const stats = await chargerStatistiques(restaurant.id, periode, inclureDemo, 10);

  return (
    <>
      <ActualisationAuto intervalleMs={10000} />
      <div className="mb-5">
        <h1 className="titre-page">Statistiques</h1>
        <p className="text-encre-doux">Calculées à partir des commandes enregistrées.</p>
      </div>
      <VueStatistiques
        devise={restaurant.devise}
        periode={periode}
        stats={stats}
        base="/admin/statistiques"
        complet
        inclureDemo={inclureDemo}
        demoActive={reglages.demoActive}
      />
    </>
  );
}
