/**
 * Bloc de statistiques partagé par le tableau de bord (version courte)
 * et la page Statistiques (version complète). Tout est calculé à partir des commandes en base.
 */
import { CheckCircle2, Clock, Receipt, ShoppingBasket, Wallet } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BarresHorizontales, Donut, GraphiqueVentes } from "./Graphiques";
import { FiltrePeriode } from "./FiltrePeriode";
import { BadgeDistance } from "@/components/ui/BadgeDistance";
import { BadgeDemo, BadgePaiement, BadgeStatut } from "@/components/ui/Badges";
import { libelleTableCourt } from "@/lib/commandes/libelles";
import { formatDateHeure } from "@/lib/dates";
import { formatFCFA, pluriel } from "@/lib/format";
import type { Periode } from "@/lib/stats/agregation";
import type { Statistiques } from "@/lib/stats/requetes";
import type { CommandeDto } from "@/lib/types";

type Props = {
  devise: string;
  periode: Periode;
  stats: Statistiques;
  base: string;
  complet: boolean;
  inclureDemo: boolean;
  demoActive: boolean;
  dernieres?: CommandeDto[];
};

export function VueStatistiques({ devise, periode, stats, base, complet, inclureDemo, demoActive, dernieres }: Props) {
  const { resume, ventes, topPlats } = stats;
  const totalModes = resume.cash.montant + resume.mobileMoney.montant;
  const partCash = totalModes ? Math.round((resume.cash.montant / totalModes) * 100) : 0;

  return (
    <>
      <FiltrePeriode base={base} periode={periode} inclureDemo={inclureDemo} demoActive={demoActive} />

      {inclureDemo && resume.nbSimulees > 0 && (
        <p className="mb-5 rounded-xl border border-terracotta/30 bg-terracotta-clair px-4 py-2.5 text-sm text-terracotta-fonce">
          <b>Mode démonstration :</b> ces chiffres incluent {pluriel(resume.nbSimulees, "commande simulée", "commandes simulées")}{" "}
          (badge DÉMO). Elles sont exclues dès que la démonstration est arrêtée.
        </p>
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" aria-label="Indicateurs">
        <Kpi titre="Chiffre d'affaires" valeur={formatFCFA(resume.chiffreAffaires, devise)} detail={`${formatFCFA(resume.encaisse, devise)} encaissés`} icone={<Wallet size={18} />} accent className="col-span-2 md:col-span-1" />
        <Kpi titre="Commandes" valeur={String(resume.nbCommandes)} detail={resume.nbAnnulees ? `${resume.nbAnnulees} annulée(s)` : "aucune annulation"} icone={<Receipt size={18} />} />
        <Kpi titre="Panier moyen" valeur={formatFCFA(resume.panierMoyen, devise)} detail="par commande" icone={<ShoppingBasket size={18} />} />
        <Kpi titre="En attente" valeur={String(resume.enAttente)} detail="reçues, en préparation ou prêtes" icone={<Clock size={18} />} />
        <Kpi titre="Terminées" valeur={String(resume.terminees)} detail="commandes servies" icone={<CheckCircle2 size={18} />} />
      </section>

      <section className="carte mt-5 min-w-0 overflow-hidden p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-foret-fonce">
          {periode.granularite === "heure" ? "Ventes par heure" : "Évolution des ventes par jour"}
        </h2>
        <p className="mb-3 text-sm text-encre-doux">
          {periode.libelle} · en {devise}
        </p>
        <GraphiqueVentes seaux={ventes} devise={devise} />
      </section>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="carte min-w-0 overflow-hidden p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-foret-fonce">Plats les plus commandés</h2>
          <p className="mb-4 text-sm text-encre-doux">{periode.libelle}</p>
          {topPlats.length === 0 ? (
            <p className="rounded-xl bg-beige/60 px-4 py-8 text-center text-sm text-encre-doux">Aucune vente sur cette période.</p>
          ) : (
            <BarresHorizontales
              lignes={topPlats.map((p) => ({
                libelle: p.nom,
                valeur: p.quantite,
                detail: `${p.quantite} × · ${formatFCFA(p.montant, devise)}`,
              }))}
            />
          )}
        </section>

        <section className="carte min-w-0 overflow-hidden p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-foret-fonce">Modes de paiement</h2>
          <p className="mb-4 text-sm text-encre-doux">{periode.libelle}</p>
          {totalModes === 0 ? (
            <p className="rounded-xl bg-beige/60 px-4 py-8 text-center text-sm text-encre-doux">Aucune vente sur cette période.</p>
          ) : (
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <Donut
                parts={[
                  { libelle: "Espèces", valeur: resume.cash.montant, couleur: "#2a2521" },
                  { libelle: "Mobile Money", valeur: resume.mobileMoney.montant, couleur: "#c24d0c" },
                ]}
                centre={`${partCash}%`}
                sousCentre="en espèces"
              />
              <ul className="min-w-0 flex-1 space-y-3 text-sm">
                <li>
                  <span className="mr-2 inline-block h-3 w-3 rounded-sm bg-foret align-middle" aria-hidden />
                  <b>Espèces</b>
                  <span className="block pl-5 text-encre-doux">
                    {formatFCFA(resume.cash.montant, devise)} · {pluriel(resume.cash.nb, "commande")}
                  </span>
                </li>
                <li>
                  <span className="mr-2 inline-block h-3 w-3 rounded-sm bg-terracotta align-middle" aria-hidden />
                  <b>Mobile Money</b>
                  <span className="block pl-5 text-encre-doux">
                    {formatFCFA(resume.mobileMoney.montant, devise)} · {pluriel(resume.mobileMoney.nb, "commande")}
                  </span>
                </li>
              </ul>
            </div>
          )}
        </section>
      </div>

      {complet ? (
        <section className="carte mt-5 overflow-hidden">
          <div className="flex flex-wrap items-baseline justify-between gap-2 p-5 pb-3">
            <h2 className="text-lg font-semibold text-foret-fonce">Ventes par {periode.granularite === "heure" ? "heure" : "jour"}</h2>
            <p className="text-sm text-encre-doux">
              {resume.heurePointe !== null ? `Heure de pointe : ${resume.heurePointe} h` : "Pas encore d'heure de pointe"}
            </p>
          </div>
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-beige text-encre-doux">
                <tr>
                  <th className="px-3 py-2.5 font-semibold sm:px-5">{periode.granularite === "heure" ? "Heure" : "Jour"}</th>
                  <th className="px-2 py-2.5 text-right font-semibold sm:px-3">Commandes</th>
                  <th className="px-3 py-2.5 text-right font-semibold sm:px-5">Chiffre d&apos;affaires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige">
                {ventes.map((s) => (
                  <tr key={s.cle} className={s.commandes === 0 ? "text-encre-doux/60" : ""}>
                    <td className="px-3 py-2.5 capitalize sm:px-5">{s.libelle}</td>
                    <td className="px-2 py-2.5 text-right sm:px-3">{s.commandes}</td>
                    <td className="px-3 py-2.5 text-right font-semibold whitespace-nowrap sm:px-5">{formatFCFA(s.chiffreAffaires, devise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        dernieres && (
          <section className="carte mt-5 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold text-foret-fonce">Dernières commandes</h2>
              <Link href="/admin/commandes" className="lien text-sm">
                Toutes les commandes →
              </Link>
            </div>
            {dernieres.length === 0 ? (
              <p className="rounded-xl bg-beige/60 px-4 py-8 text-center text-sm text-encre-doux">
                Aucune commande pour l&apos;instant. Elles apparaîtront ici dès que les clients commanderont.
              </p>
            ) : (
              <ul className="divide-y divide-beige">
                {dernieres.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3">
                    <span className="shrink-0 text-xs text-encre-doux sm:w-24 sm:text-sm">{formatDateHeure(c.creeLe)}</span>
                    <b className="shrink-0 whitespace-nowrap sm:w-28">
                      N° {c.numero} · {libelleTableCourt(c)}
                    </b>
                    <BadgeStatut statut={c.statut} />
                    <BadgePaiement mode={c.modePaiement} statut={c.statutPaiement} />
                    {c.aEmporter && <BadgeDistance compact />}
                    {c.estSimulee && <BadgeDemo />}
                    <span className="ml-auto font-semibold text-foret-fonce">{formatFCFA(c.total, devise)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      )}
    </>
  );
}

function Kpi({ titre, valeur, detail, icone, accent = false, className = "" }: { titre: string; valeur: string; detail: string; icone: ReactNode; accent?: boolean; className?: string }) {
  return (
    <div className={`carte min-w-0 p-3.5 sm:p-4 ${accent ? "border-foret/30 bg-foret text-white" : ""} ${className}`}>
      <p className={`flex items-center justify-between text-xs font-semibold tracking-wide uppercase ${accent ? "text-white/75" : "text-encre-doux"}`}>
        {titre}
        <span className={accent ? "text-white/70" : "text-foret"} aria-hidden>
          {icone}
        </span>
      </p>
      <p className={`mt-2 text-xl leading-tight font-semibold break-words ${accent ? "text-white" : "text-foret-fonce"}`}>{valeur}</p>
      <p className={`mt-0.5 text-xs ${accent ? "text-white/70" : "text-encre-doux"}`}>{detail}</p>
    </div>
  );
}
