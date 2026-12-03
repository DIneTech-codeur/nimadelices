import { Banknote, Smartphone } from "lucide-react";
import { classeCouleurRepere } from "@/lib/commandes/repere";
import {
  LIBELLES_MODE,
  LIBELLES_PAIEMENT,
  LIBELLES_STATUT,
  type ModePaiement,
  type StatutCommande,
  type StatutPaiement,
} from "@/lib/commandes/statuts";

const STYLE_STATUT: Record<StatutCommande, string> = {
  nouvelle: "bg-terracotta-clair text-terracotta-fonce",
  en_preparation: "bg-ambre-clair text-ambre",
  prete: "bg-menthe-clair text-foret",
  servie: "bg-beige text-encre-doux",
  annulee: "bg-rouge-clair text-rouge",
};

const STYLE_PAIEMENT: Record<StatutPaiement, string> = {
  cash_a_payer: "bg-ambre-clair text-ambre",
  cash_paye: "bg-menthe-clair text-foret",
  mm_en_attente: "bg-ciel-clair text-ciel",
  mm_paye: "bg-menthe-clair text-foret",
  echoue: "bg-rouge-clair text-rouge",
};

export function BadgeStatut({ statut }: { statut: StatutCommande }) {
  return <span className={`badge ${STYLE_STATUT[statut]}`}>{LIBELLES_STATUT[statut]}</span>;
}

/** Mode + statut de paiement : « Espèces · À encaisser », « Mobile Money · Payé »… */
export function BadgePaiement({ mode, statut }: { mode: ModePaiement; statut: StatutPaiement }) {
  const Icone = mode === "cash" ? Banknote : Smartphone;
  return (
    <span className={`badge ${STYLE_PAIEMENT[statut]}`} title={LIBELLES_MODE[mode]}>
      <Icone size={13} aria-hidden /> {LIBELLES_PAIEMENT[statut]}
    </span>
  );
}

/** Marque toute commande générée par le simulateur : jamais confondue avec une vraie vente. */
export function BadgeDemo() {
  return (
    <span className="badge bg-encre text-white" title="Commande simulée (démonstration)">
      DÉMO
    </span>
  );
}

/**
 * Repère du client à sa table : « Client A », « Client B »… et son prénom s'il en a donné un.
 * Permet de ne jamais mélanger deux commandes passées à la même table.
 */
export function BadgeRepere({ repere, nom }: { repere: string | null; nom?: string | null }) {
  if (!repere && !nom) return null;
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-1.5">
      {repere && (
        <span className={`badge ${classeCouleurRepere(repere)}`} title="Repère du client à cette table">
          Client {repere}
        </span>
      )}
      {nom && (
        <span className="badge max-w-[11rem] bg-white text-encre ring-1 ring-beige-fonce" title={`Pour : ${nom}`}>
          <span className="truncate">« {nom} »</span>
        </span>
      )}
    </span>
  );
}

/** Grosse pastille ronde avec la lettre du client (A, B, C…) : lisible de loin en cuisine. */
export function PastilleRepere({ repere }: { repere: string | null }) {
  if (!repere) return null;
  return (
    <span
      className={`grid h-9 min-w-9 shrink-0 place-items-center rounded-full px-1.5 font-display text-xl leading-none font-semibold ${classeCouleurRepere(repere)}`}
      title={`Client ${repere} à cette table`}
      aria-label={`Client ${repere}`}
    >
      {repere}
    </span>
  );
}
