import type { LucideIcon } from "lucide-react";

/**
 * Onglets d'écran (cuisine, serveur) : grandes pastilles tactiles avec icône,
 * libellé, compteur et indicateur coloré de l'onglet actif.
 * Pensés pour un fond vert foncé (barre d'en-tête).
 */

type Accent = "terracotta" | "ambre" | "foret" | "ardoise";

export type ItemOnglet<T extends string> = {
  cle: T;
  libelle: string;
  icone: LucideIcon;
  nb: number;
  accent: Accent;
  /** La pastille pulse tant qu'il y a quelque chose à faire. */
  alerte?: boolean;
};

const PASTILLE: Record<Accent, string> = {
  terracotta: "bg-terracotta text-white",
  ambre: "bg-ambre text-white",
  foret: "bg-foret-moyen text-white",
  ardoise: "bg-encre-doux text-white",
};
const BARRE: Record<Accent, string> = {
  terracotta: "bg-terracotta",
  ambre: "bg-ambre",
  foret: "bg-foret-moyen",
  ardoise: "bg-encre-doux",
};
const ICONE: Record<Accent, string> = {
  terracotta: "text-terracotta",
  ambre: "text-ambre",
  foret: "text-foret-moyen",
  ardoise: "text-encre-doux",
};

export function Onglets<T extends string>({
  items,
  actif,
  onChoisir,
  etiquette,
}: {
  items: ItemOnglet<T>[];
  actif: T;
  onChoisir: (cle: T) => void;
  etiquette: string;
}) {
  return (
    <nav aria-label={etiquette} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map(({ cle, libelle, icone: Icone, nb, accent, alerte }) => {
        const estActif = cle === actif;
        const pastille = nb > 0 ? PASTILLE[accent] : estActif ? "bg-beige-fonce text-encre-doux" : "bg-white/20 text-white";
        return (
          <button
            key={cle}
            type="button"
            onClick={() => onChoisir(cle)}
            aria-pressed={estActif}
            className={`relative flex min-h-16 flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl px-1.5 pt-2 pb-2.5 text-center text-[11px] leading-tight font-semibold transition duration-150 select-none active:scale-[0.97] sm:text-xs ${
              estActif
                ? "bg-beige-clair text-foret-fonce shadow-[0_10px_20px_-10px_rgba(0,0,0,0.6)] ring-1 ring-white/70"
                : "bg-white/10 text-white/90 ring-1 ring-white/15 hover:bg-white/20 hover:ring-white/30"
            }`}
          >
            <span className="relative">
              <Icone size={21} aria-hidden className={estActif ? ICONE[accent] : ""} />
              <span
                className={`absolute -top-2 -right-4 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] leading-none font-bold ${pastille} ${
                  alerte && nb > 0 ? "pulsation" : ""
                }`}
              >
                {nb}
              </span>
            </span>
            <span>{libelle}</span>
            {estActif && <span aria-hidden className={`absolute inset-x-5 bottom-0 h-1 rounded-t-full ${BARRE[accent]}`} />}
          </button>
        );
      })}
    </nav>
  );
}
