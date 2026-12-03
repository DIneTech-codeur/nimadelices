/**
 * Graphiques en SVG pur (aucune librairie) - alimentés uniquement par les
 * commandes réellement enregistrées. Composants serveur : zéro JavaScript côté client.
 */
import { formatCompact, formatFCFA } from "@/lib/format";
import type { Seau } from "@/lib/stats/agregation";

/** Arrondit un maximum vers le haut sur une échelle lisible (1, 2, 5 × 10^n). */
function maximumLisible(valeur: number): number {
  if (valeur <= 0) return 1000;
  const puissance = 10 ** Math.floor(Math.log10(valeur));
  for (const facteur of [1, 2, 2.5, 5, 10]) if (facteur * puissance >= valeur) return facteur * puissance;
  return 10 * puissance;
}

export function GraphiqueVentes({ seaux, devise }: { seaux: Seau[]; devise: string }) {
  const total = seaux.reduce((s, x) => s + x.chiffreAffaires, 0);
  if (total === 0) {
    return (
      <p className="grid h-48 place-items-center rounded-xl bg-beige/60 text-center text-sm text-encre-doux">
        Aucune vente sur cette période.
        <br />
        Les commandes apparaîtront ici dès qu&apos;elles seront passées.
      </p>
    );
  }

  const L = 640;
  const H = 250;
  const marge = { g: 46, d: 8, h: 12, b: 30 };
  const largeur = L - marge.g - marge.d;
  const hauteur = H - marge.h - marge.b;
  const maxi = maximumLisible(Math.max(...seaux.map((s) => s.chiffreAffaires)));
  const pas = largeur / seaux.length;
  const largeurBarre = Math.min(46, pas * 0.64);
  const pic = Math.max(...seaux.map((s) => s.chiffreAffaires));
  const saut = Math.ceil(seaux.length / 12); // une étiquette sur N quand il y a beaucoup de barres

  return (
    <svg viewBox={`0 0 ${L} ${H}`} className="h-auto w-full" role="img" aria-label="Graphique des ventes">
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const y = marge.h + hauteur * (1 - t);
        return (
          <g key={t}>
            <line x1={marge.g} x2={L - marge.d} y1={y} y2={y} stroke="#dccfb2" strokeWidth={t === 0 ? 1.5 : 1} strokeDasharray={t === 0 ? undefined : "3 4"} />
            <text x={marge.g - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#596860">
              {formatCompact(maxi * t)}
            </text>
          </g>
        );
      })}
      {seaux.map((s, i) => {
        const h = (s.chiffreAffaires / maxi) * hauteur;
        const x = marge.g + pas * i + (pas - largeurBarre) / 2;
        const y = marge.h + hauteur - h;
        const estPic = s.chiffreAffaires === pic;
        return (
          <g key={s.cle}>
            <title>{`${s.libelle} : ${s.commandes} commande(s) · ${formatFCFA(s.chiffreAffaires, devise)}`}</title>
            {s.chiffreAffaires > 0 && (
              <rect x={x} y={y} width={largeurBarre} height={h} rx={4} fill={estPic ? "#c24d0c" : "#2a2521"} />
            )}
            {i % saut === 0 && (
              <text x={x + largeurBarre / 2} y={H - 10} textAnchor="middle" fontSize="11" fill="#596860">
                {s.libelle}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export type PartDonut = { libelle: string; valeur: number; couleur: string };

export function Donut({ parts, centre, sousCentre }: { parts: PartDonut[]; centre: string; sousCentre: string }) {
  const total = parts.reduce((s, p) => s + p.valeur, 0);
  const rayon = 42;
  const circonference = 2 * Math.PI * rayon;
  let cumul = 0;
  return (
    <svg viewBox="0 0 120 120" className="h-40 w-40 shrink-0" role="img" aria-label="Répartition des modes de paiement">
      <circle cx="60" cy="60" r={rayon} fill="none" stroke="#f1e8d5" strokeWidth="16" />
      {total > 0 &&
        parts
          .filter((p) => p.valeur > 0)
          .map((p) => {
            const longueur = (p.valeur / total) * circonference;
            const segment = (
              <circle
                key={p.libelle}
                cx="60"
                cy="60"
                r={rayon}
                fill="none"
                stroke={p.couleur}
                strokeWidth="16"
                strokeDasharray={`${longueur} ${circonference - longueur}`}
                strokeDashoffset={-cumul}
                transform="rotate(-90 60 60)"
              />
            );
            cumul += longueur;
            return segment;
          })}
      <text x="60" y="58" textAnchor="middle" fontSize="16" fontWeight="700" fill="#153427">
        {centre}
      </text>
      <text x="60" y="73" textAnchor="middle" fontSize="8.5" fill="#596860">
        {sousCentre}
      </text>
    </svg>
  );
}

export function BarresHorizontales({
  lignes,
}: {
  lignes: { libelle: string; valeur: number; detail: string }[];
}) {
  const maxi = Math.max(1, ...lignes.map((l) => l.valeur));
  return (
    <ol className="space-y-3.5">
      {lignes.map((l, i) => (
        <li key={l.libelle} className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-sm">
            <span className="min-w-0 truncate font-semibold">
              <span className="mr-1.5 text-encre-doux">{i + 1}.</span>
              {l.libelle}
            </span>
            <span className="shrink-0 text-xs text-encre-doux sm:text-sm">{l.detail}</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-beige">
            <div className={`h-full rounded-full ${i === 0 ? "bg-terracotta" : "bg-foret"}`} style={{ width: `${(l.valeur / maxi) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
