import { ChevronDown, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BoutonConfirmer } from "@/components/ui/BoutonConfirmer";
import { ActualisationAuto } from "@/components/ui/ActualisationAuto";
import { BadgeDistance } from "@/components/ui/BadgeDistance";
import { BadgeDemo, BadgePaiement, BadgeRepere, BadgeStatut } from "@/components/ui/Badges";
import { Message } from "@/components/ui/Message";
import { libelleRetrait } from "@/lib/commandes/libelles";
import { exigerAdmin } from "@/lib/auth/acces";
import { rechercherCommandes } from "@/lib/commandes/requetes";
import {
  LIBELLES_MODE,
  LIBELLES_STATUT,
  MODES_PAIEMENT,
  STATUTS_COMMANDE,
  attentePaiement,
  erreurAvantPreparation,
  peutEncaisserCash,
  transitionAutorisee,
  type StatutCommande,
} from "@/lib/commandes/statuts";
import { ajouterJoursISO, bornesJour, dateLocaleISO, estDateISOValide, formatDateHeure } from "@/lib/dates";
import { formatFCFA, pluriel } from "@/lib/format";
import { changerStatutAdmin, encaisserAdmin } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Commandes" };

type Params = { ok?: string; erreur?: string; du?: string; au?: string; statut?: string; mode?: string; type?: string; table?: string; q?: string; page?: string };

const PAR_PAGE = 25;

const ACTIONS: { vers: StatutCommande; libelle: string; classe: string }[] = [
  { vers: "en_preparation", libelle: "Commencer la préparation", classe: "btn-doux" },
  { vers: "prete", libelle: "Marquer comme prête", classe: "btn-doux" },
  { vers: "servie", libelle: "Marquer comme servie", classe: "btn-primaire" },
];

function chaineRequete(valeurs: Record<string, string | undefined>): string {
  const q = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(valeurs)) if (valeur) q.set(cle, valeur);
  const texte = q.toString();
  return texte ? `?${texte}` : "";
}

export default async function PageCommandes({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const { restaurant } = await exigerAdmin();

  const aujourdhui = dateLocaleISO();
  let du = p.du && estDateISOValide(p.du) ? p.du : aujourdhui;
  let au = p.au && estDateISOValide(p.au) ? p.au : du > aujourdhui ? du : aujourdhui;
  if (au < du) [du, au] = [au, du];

  const statut = STATUTS_COMMANDE.find((s) => s === p.statut);
  const mode = MODES_PAIEMENT.find((m) => m === p.mode);
  const type = p.type === "reelles" || p.type === "demo" ? p.type : "toutes";
  const table = Number.isInteger(Number(p.table)) && Number(p.table) > 0 ? Number(p.table) : undefined;
  const q = p.q?.trim().slice(0, 60) || undefined;
  const page = Math.max(1, Math.min(500, Number(p.page) || 1));

  const resultat = await rechercherCommandes(restaurant.id, {
    debut: bornesJour(du).debut,
    fin: bornesJour(au).fin,
    statut,
    mode,
    type,
    table,
    q,
    page,
    parPage: PAR_PAGE,
  });

  const filtresActuels = { du, au, statut, mode, type: type === "toutes" ? undefined : type, table: table ? String(table) : undefined, q };
  const lienPage = (n: number) => `/admin/commandes${chaineRequete({ ...filtresActuels, page: n > 1 ? String(n) : undefined })}`;
  const retourActuel = lienPage(page);

  return (
    <>
      <ActualisationAuto intervalleMs={8000} />
      <Message ok={p.ok} erreur={p.erreur} />
      <h1 className="titre-page">Commandes</h1>
      <p className="mb-5 text-encre-doux">Historique, recherche et suivi de toutes les commandes.</p>

      <form method="get" className="carte space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-encre-doux">Raccourcis :</span>
          <Link href={`/admin/commandes${chaineRequete({ du: aujourdhui, au: aujourdhui })}`} className="btn btn-doux btn-petit">
            Aujourd&apos;hui
          </Link>
          <Link href={`/admin/commandes${chaineRequete({ du: ajouterJoursISO(aujourdhui, -6), au: aujourdhui })}`} className="btn btn-doux btn-petit">
            7 derniers jours
          </Link>
          <Link href={`/admin/commandes${chaineRequete({ du: ajouterJoursISO(aujourdhui, -29), au: aujourdhui })}`} className="btn btn-doux btn-petit">
            30 derniers jours
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label>
            <span className="etiquette">Du</span>
            <input type="date" name="du" defaultValue={du} max={aujourdhui} className="champ" />
          </label>
          <label>
            <span className="etiquette">Au</span>
            <input type="date" name="au" defaultValue={au} max={aujourdhui} className="champ" />
          </label>
          <label>
            <span className="etiquette">Statut</span>
            <select name="statut" defaultValue={statut ?? ""} className="champ">
              <option value="">Tous</option>
              {STATUTS_COMMANDE.map((s) => (
                <option key={s} value={s}>
                  {LIBELLES_STATUT[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="etiquette">Paiement</span>
            <select name="mode" defaultValue={mode ?? ""} className="champ">
              <option value="">Tous</option>
              {MODES_PAIEMENT.map((m) => (
                <option key={m} value={m}>
                  {m === "cash" ? "Espèces" : LIBELLES_MODE[m]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="etiquette">Table</span>
            <input type="number" name="table" min={1} defaultValue={table ?? ""} className="champ" placeholder="Toutes" />
          </label>
          <label className="sm:col-span-2">
            <span className="etiquette">Recherche (numéro, plat, remarque)</span>
            <input type="search" name="q" defaultValue={q ?? ""} className="champ" placeholder="ex : 012, poulet, sans piment" maxLength={60} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primaire">
            <Search size={17} aria-hidden /> Filtrer
          </button>
          <Link href="/admin/commandes" className="btn btn-fantome">
            Réinitialiser
          </Link>
        </div>
      </form>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <p className="carte p-4">
          <span className="block text-xs font-semibold tracking-wide text-encre-doux uppercase">Résultats</span>
          <span className="text-2xl font-semibold text-foret-fonce">{resultat.total}</span>
          <span className="text-sm text-encre-doux"> commande(s)</span>
        </p>
        <p className="carte p-4 sm:col-span-2">
          <span className="block text-xs font-semibold tracking-wide text-encre-doux uppercase">Chiffre d&apos;affaires (hors annulées)</span>
          <span className="text-2xl font-semibold text-terracotta">{formatFCFA(resultat.chiffreAffaires, restaurant.devise)}</span>
        </p>
      </div>

      <ul className="mt-5 space-y-3">
        {resultat.commandes.length === 0 && (
          <li className="carte p-10 text-center text-encre-doux">Aucune commande ne correspond à ces filtres.</li>
        )}
        {resultat.commandes.map((c) => (
          <li key={c.id}>
            <details className="carte group overflow-hidden">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1.5 p-3.5 sm:p-4">
                <span className="shrink-0 text-xs text-encre-doux sm:w-24 sm:text-sm">{formatDateHeure(c.creeLe)}</span>
                <b className="shrink-0 whitespace-nowrap sm:w-40">
                  N° {c.numero} · {libelleRetrait(c)}
                </b>
                <BadgeStatut statut={c.statut} />
                <BadgePaiement mode={c.modePaiement} statut={c.statutPaiement} />
                {c.aEmporter ? <BadgeDistance compact /> : <BadgeRepere repere={c.repere} nom={c.nomClient} />}
                {c.estSimulee && <BadgeDemo />}
                <span className="ml-auto flex items-center gap-2 font-semibold text-foret-fonce">
                  {formatFCFA(c.total, restaurant.devise)}
                  <ChevronDown size={18} className="text-encre-doux transition group-open:rotate-180" aria-hidden />
                </span>
              </summary>
              <div className="border-t border-beige bg-beige-clair/60 p-3.5 sm:p-4">
                <ul className="divide-y divide-beige text-sm">
                  {c.lignes.map((l) => (
                    <li key={l.id} className="flex items-start justify-between gap-3 py-1.5">
                      <span className="min-w-0 flex-1 break-words">
                        <b>{l.quantite} ×</b> {l.nom} <span className="text-encre-doux">({formatFCFA(l.prix, restaurant.devise)})</span>
                      </span>
                      <span className="shrink-0 font-semibold">{formatFCFA(l.prix * l.quantite, restaurant.devise)}</span>
                    </li>
                  ))}
                </ul>
                {c.note && <p className="mt-3 rounded-lg bg-ambre-clair px-3 py-2 text-sm">Remarque du client : {c.note}</p>}
                <p className="mt-3 text-xs text-encre-doux">{pluriel(c.lignes.reduce((s, l) => s + l.quantite, 0), "article")}</p>
                {(c.preparePar || c.serviPar) && (
                  <p className="mt-2 text-xs text-encre-doux">
                    {c.preparePar && (
                      <>
                        Préparée par <b>{c.preparePar}</b>
                      </>
                    )}
                    {c.preparePar && c.serviPar && " · "}
                    {c.serviPar && (
                      <>
                        Servie par <b>{c.serviPar}</b>
                      </>
                    )}
                  </p>
                )}

                {attentePaiement(c) && (
                  <p className="mt-3 rounded-lg bg-beige px-3 py-2 text-sm text-encre-doux ring-1 ring-beige-fonce">
                    Paiement en attente : la préparation est verrouillée tant que le serveur n&apos;a pas encaissé (ou que le Mobile Money n&apos;est pas confirmé).
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {ACTIONS.filter((a) => transitionAutorisee(c.statut, a.vers) && !erreurAvantPreparation(c, a.vers)).map((a) => (
                    <form key={a.vers} action={changerStatutAdmin}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="statut" value={a.vers} />
                      <input type="hidden" name="retour" value={retourActuel} />
                      <button type="submit" className={`btn btn-petit ${a.classe}`}>
                        {a.libelle}
                      </button>
                    </form>
                  ))}
                  {peutEncaisserCash(c) && (
                    <form action={encaisserAdmin}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="retour" value={retourActuel} />
                      <button type="submit" className="btn btn-secondaire btn-petit">
                        Cash encaissé
                      </button>
                    </form>
                  )}
                  {transitionAutorisee(c.statut, "annulee") && (
                    <form action={changerStatutAdmin}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="statut" value="annulee" />
                      <input type="hidden" name="retour" value={retourActuel} />
                      <BoutonConfirmer message={`Annuler la commande n° ${c.numero} ?`} className="btn btn-fantome btn-petit text-rouge">
                        Annuler la commande
                      </BoutonConfirmer>
                    </form>
                  )}
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>

      {(page > 1 || resultat.pageSuivante) && (
        <nav className="mt-5 flex flex-wrap items-center justify-between gap-2" aria-label="Pagination">
          {page > 1 ? (
            <Link href={lienPage(page - 1)} className="btn btn-doux">
              ← Plus récentes
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-encre-doux">Page {page}</span>
          {resultat.pageSuivante ? (
            <Link href={lienPage(page + 1)} className="btn btn-doux">
              Plus anciennes →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
