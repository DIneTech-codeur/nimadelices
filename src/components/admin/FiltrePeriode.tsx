import Link from "next/link";
import type { FiltrePeriode as Filtre, Periode } from "@/lib/stats/agregation";
import { dateLocaleISO } from "@/lib/dates";
import { lienStats } from "@/lib/stats/params";

const PILULES: { filtre: Filtre; libelle: string }[] = [
  { filtre: "aujourdhui", libelle: "Aujourd'hui" },
  { filtre: "semaine", libelle: "Cette semaine" },
  { filtre: "mois", libelle: "Ce mois" },
];

/** Filtres de période : aujourd'hui, semaine, mois ou période personnalisée. */
export function FiltrePeriode({
  base,
  periode,
  inclureDemo,
  demoActive,
}: {
  base: string;
  periode: Periode;
  inclureDemo: boolean;
  demoActive: boolean;
}) {
  // On ne force le paramètre « demo » dans l'URL que s'il diffère du comportement par défaut.
  const demoParam = inclureDemo === demoActive ? null : inclureDemo;
  return (
    <div className="mb-5 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {PILULES.map((p) => {
          const actif = periode.filtre === p.filtre;
          return (
            <Link
              key={p.filtre}
              href={lienStats(base, { periode: p.filtre, demo: demoParam })}
              aria-current={actif ? "true" : undefined}
              className={`btn btn-petit ${actif ? "btn-primaire" : "bg-white text-encre ring-1 ring-beige-fonce hover:bg-beige"}`}
            >
              {p.libelle}
            </Link>
          );
        })}
        <Link
          href={lienStats(base, { periode: "perso", du: periode.debutISO, au: periode.finISO, demo: demoParam })}
          aria-current={periode.filtre === "perso" ? "true" : undefined}
          className={`btn btn-petit ${periode.filtre === "perso" ? "btn-primaire" : "bg-white text-encre ring-1 ring-beige-fonce hover:bg-beige"}`}
        >
          Période personnalisée
        </Link>
      </div>

      {periode.filtre === "perso" && (
        <form method="get" action={base} className="carte grid gap-3 p-4 sm:flex sm:flex-wrap sm:items-end">
          <input type="hidden" name="periode" value="perso" />
          {demoParam !== null && <input type="hidden" name="demo" value={demoParam ? "1" : "0"} />}
          <label className="min-w-0">
            <span className="etiquette">Du</span>
            <input type="date" name="du" defaultValue={periode.debutISO} max={dateLocaleISO()} required className="champ" />
          </label>
          <label className="min-w-0">
            <span className="etiquette">Au</span>
            <input type="date" name="au" defaultValue={periode.finISO} max={dateLocaleISO()} required className="champ" />
          </label>
          <button type="submit" className="btn btn-primaire w-full sm:w-auto">
            Afficher
          </button>
          <p className="text-xs text-encre-doux">92 jours maximum.</p>
        </form>
      )}
    </div>
  );
}
