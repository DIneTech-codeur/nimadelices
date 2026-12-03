import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Bouton d'action des cartes de commande : icône dans une pastille, libellé
 * lisible sur deux lignes, indicateur de chargement. Variantes alignées sur
 * l'identité DineTech (vert forêt, terre cuite).
 */

type Variante = "primaire" | "accent" | "secondaire" | "doux" | "danger" | "fantome";

const CLASSES: Record<Variante, string> = {
  primaire: "btn-primaire",
  accent: "btn-accent",
  secondaire: "btn-secondaire",
  doux: "btn-doux",
  danger: "btn-danger",
  fantome: "btn-fantome",
};

/** Variantes à fond foncé : la pastille d'icône est blanche translucide. */
const FOND_FONCE: Variante[] = ["primaire", "accent", "danger"];

export function BoutonAction({
  icone: Icone,
  variante = "primaire",
  grand = true,
  enCours = false,
  className = "",
  children,
  ...reste
}: {
  icone?: LucideIcon;
  variante?: Variante;
  grand?: boolean;
  enCours?: boolean;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const pastille = FOND_FONCE.includes(variante) ? "bg-white/20" : "bg-foret/10";
  return (
    <button
      type="button"
      {...reste}
      disabled={reste.disabled || enCours}
      className={`btn ${CLASSES[variante]} ${grand ? "btn-grand w-full" : "btn-petit"} ${className}`}
    >
      {Icone && (
        <span className={`grid shrink-0 place-items-center rounded-lg ${grand ? "h-8 w-8" : "h-6 w-6"} ${pastille}`}>
          {enCours ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
          ) : (
            <Icone size={grand ? 18 : 15} aria-hidden />
          )}
        </span>
      )}
      <span className="min-w-0 text-balance">{children}</span>
    </button>
  );
}
