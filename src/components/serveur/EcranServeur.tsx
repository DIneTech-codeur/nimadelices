"use client";

/**
 * Écran serveur en salle. Le serveur est le seul (avec le patron) à encaisser le cash :
 *  1. « À encaisser » : le client paie en espèces à la table → le serveur encaisse →
 *     la commande se DÉBLOQUE en cuisine (« payer d'abord ») ;
 *  2. « À servir » : la cuisine a marqué « prête » → le serveur apporte le plat →
 *     il marque « servie » ;
 *  3. « En cuisine » et « Servies » : suivi de ce qui se prépare et de ce qui est fini.
 * Alerte sonore distincte pour un cash à encaisser et pour un plat prêt.
 */
import {
  BellRing,
  ChefHat,
  CircleCheckBig,
  Clock,
  HandCoins,
  Hourglass,
  Maximize2,
  ShoppingBag,
  Minimize2,
  Utensils,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BadgeDistance } from "@/components/ui/BadgeDistance";
import { BadgeDemo, BadgePaiement, BadgeRepere, PastilleRepere } from "@/components/ui/Badges";
import { BoutonAction } from "@/components/ui/BoutonAction";
import { Onglets } from "@/components/ui/Onglets";
import { libelleTable } from "@/lib/commandes/libelles";
import { peutEncaisserCash } from "@/lib/commandes/statuts";
import { formatHeure, minutesDepuis } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";
import type { CommandeDto } from "@/lib/types";

type Onglet = "a_encaisser" | "a_servir" | "a_retirer" | "en_cuisine" | "servies";

type Props = {
  slug: string;
  restaurantNom: string;
  devise: string;
  initiales: CommandeDto[];
  heureServeur: number;
  estPatron: boolean;
  actionDeconnexion: () => Promise<void>;
};

const INTERVALLE_MS = 4000;

/** Plat prêt à servir : trois notes joyeuses. */
function bipPlatPret(ctx: AudioContext) {
  [523, 659, 784].forEach((freq, i) => jouerNote(ctx, freq, ctx.currentTime + i * 0.14, 0.22));
}
/** Cash à encaisser : deux notes courtes et aiguës (« tiroir-caisse »). */
function bipCash(ctx: AudioContext) {
  [988, 1319].forEach((freq, i) => jouerNote(ctx, freq, ctx.currentTime + i * 0.12, 0.16));
}
function jouerNote(ctx: AudioContext, frequence: number, debut: number, duree: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = frequence;
  gain.gain.setValueAtTime(0.0001, debut);
  gain.gain.exponentialRampToValueAtTime(0.25, debut + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  osc.connect(gain).connect(ctx.destination);
  osc.start(debut);
  osc.stop(debut + duree + 0.02);
}

export function EcranServeur({ slug, restaurantNom, devise, initiales, heureServeur, estPatron, actionDeconnexion }: Props) {
  const router = useRouter();
  const [commandes, setCommandes] = useState<CommandeDto[]>(initiales);
  const [maintenant, setMaintenant] = useState(heureServeur);
  const [onglet, setOnglet] = useState<Onglet>(() => (initiales.some(peutEncaisserCash) ? "a_encaisser" : "a_servir"));
  const [sonActif, setSonActif] = useState(false);
  const [reseauFaible, setReseauFaible] = useState(false);
  const [enCours, setEnCours] = useState<number | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [pleinEcran, setPleinEcran] = useState(false);

  const cashConnus = useRef<Set<number>>(new Set(initiales.filter(peutEncaisserCash).map((c) => c.id)));
  const pretesConnues = useRef<Set<number>>(new Set(initiales.filter((c) => c.statut === "prete").map((c) => c.id)));
  const audioRef = useRef<AudioContext | null>(null);
  const sonRef = useRef(false);

  useEffect(() => {
    sonRef.current = sonActif;
  }, [sonActif]);

  async function basculerSon() {
    if (sonActif) {
      setSonActif(false);
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioRef.current) audioRef.current = new Ctx();
    try {
      await audioRef.current.resume();
    } catch {
      /* ignoré */
    }
    bipPlatPret(audioRef.current);
    setSonActif(true);
  }

  useEffect(() => {
    let actif = true;
    const charger = async () => {
      try {
        const reponse = await fetch("/api/serveur/commandes", { cache: "no-store" });
        if (reponse.status === 401) {
          router.refresh();
          return;
        }
        if (!reponse.ok) throw new Error("Réponse invalide");
        const donnees = (await reponse.json()) as { commandes: CommandeDto[]; heureServeur: number };
        if (!actif) return;

        const nouveauxCash = donnees.commandes.filter((c) => peutEncaisserCash(c) && !cashConnus.current.has(c.id));
        const nouvellesPretes = donnees.commandes.filter((c) => c.statut === "prete" && !pretesConnues.current.has(c.id));
        donnees.commandes.filter(peutEncaisserCash).forEach((c) => cashConnus.current.add(c.id));
        donnees.commandes.filter((c) => c.statut === "prete").forEach((c) => pretesConnues.current.add(c.id));

        if (sonRef.current && audioRef.current) {
          if (nouvellesPretes.length > 0) bipPlatPret(audioRef.current);
          else if (nouveauxCash.length > 0) bipCash(audioRef.current);
        }
        setCommandes(donnees.commandes);
        setMaintenant(donnees.heureServeur);
        setReseauFaible(false);
      } catch {
        if (actif) setReseauFaible(true);
      }
    };
    const minuterie = setInterval(charger, INTERVALLE_MS);
    return () => {
      actif = false;
      clearInterval(minuterie);
    };
  }, [router]);

  useEffect(() => {
    const surChangement = () => setPleinEcran(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", surChangement);
    return () => document.removeEventListener("fullscreenchange", surChangement);
  }, []);

  function basculerPleinEcran() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  async function agir(id: number, corps: { action: "encaisser" } | { action: "statut"; statut: "servie" }) {
    if (enCours !== null) return;
    setEnCours(id);
    setErreur(null);
    try {
      const reponse = await fetch(`/api/serveur/commandes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      if (reponse.status === 401) {
        router.refresh();
        return;
      }
      const donnees = (await reponse.json().catch(() => null)) as CommandeDto | { message?: string } | null;
      if (!reponse.ok || !donnees || !("id" in donnees)) {
        setErreur((donnees && "message" in donnees && donnees.message) || "Action impossible. Réessayez.");
        return;
      }
      setCommandes((prec) => prec.map((c) => (c.id === id ? donnees : c)));
    } catch {
      setErreur("Réseau faible. Réessayez.");
    } finally {
      setEnCours(null);
    }
  }

  function encaisser(c: CommandeDto) {
    const qui = `table ${c.tableNumero}${c.repere ? ` · client ${c.repere}` : ""}${c.nomClient ? ` (${c.nomClient})` : ""}`;
    // Geste sensible : il débloque la préparation en cuisine.
    if (window.confirm(`Confirmez-vous avoir reçu ${formatFCFA(c.total, devise)} en espèces - ${qui} ?`)) {
      void agir(c.id, { action: "encaisser" });
    }
  }

  // ----- Listes par onglet -----
  const aEncaisser = commandes.filter(peutEncaisserCash);
  const aServir = commandes.filter((c) => c.statut === "prete" && !c.aEmporter);
  const aRetirer = commandes.filter((c) => c.statut === "prete" && c.aEmporter);
  const enCuisine = commandes.filter((c) => (c.statut === "nouvelle" || c.statut === "en_preparation") && !peutEncaisserCash(c));
  const servies = commandes
    .filter((c) => c.statut === "servie")
    .sort((a, b) => b.misAJourLe.localeCompare(a.misAJourLe))
    .slice(0, 15);

  const listeAffichee =
    onglet === "a_encaisser" ? aEncaisser : onglet === "a_servir" ? aServir : onglet === "a_retirer" ? aRetirer : onglet === "en_cuisine" ? enCuisine : servies;

  const actives = commandes.filter((c) => c.statut !== "servie" && c.statut !== "annulee");
  const autresSurTable = (c: CommandeDto) =>
    c.aEmporter
      ? []
      : actives.filter((x) => !x.aEmporter && x.tableNumero === c.tableNumero && x.id !== c.id).map((x) => x.repere ?? `N° ${x.numero}`);

  return (
    <div className="min-h-dvh bg-beige">

      <header className="sticky top-0 z-20 bg-foret text-white shadow-lg">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/12 ring-1 ring-white/15" aria-hidden>
            <Utensils size={22} />
          </span>
          <div className="mr-auto min-w-0 leading-tight">
            <p className="text-xs font-semibold tracking-wide text-white/60 uppercase">Service en salle</p>
            <p className="truncate font-display text-base font-semibold sm:text-lg">{restaurantNom}</p>
          </div>
          <span className={`badge ${reseauFaible ? "bg-rouge text-white" : "bg-white/15 text-white"}`} role="status" aria-live="polite">
            {reseauFaible ? <WifiOff size={13} aria-hidden /> : <Wifi size={13} aria-hidden />}
            {reseauFaible ? "Réseau faible" : "En direct"}
          </span>
          <button
            type="button"
            onClick={basculerSon}
            className={`btn btn-petit whitespace-nowrap ${sonActif ? "bg-menthe-clair text-foret ring-1 ring-foret/20" : "btn-accent"}`}
            aria-pressed={sonActif}
          >
            {sonActif ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
            {sonActif ? "Son activé" : "Activer le son"}
          </button>
          <button
            type="button"
            onClick={basculerPleinEcran}
            className="btn btn-clair btn-petit whitespace-nowrap"
            aria-label={pleinEcran ? "Quitter le plein écran" : "Plein écran"}
          >
            {pleinEcran ? <Minimize2 size={16} aria-hidden /> : <Maximize2 size={16} aria-hidden />}
            <span className="hidden sm:inline">{pleinEcran ? "Quitter" : "Plein écran"}</span>
          </button>
          {estPatron ? (
            <Link href="/admin" className="btn btn-clair btn-petit whitespace-nowrap">
              Administration
            </Link>
          ) : (
            <form action={actionDeconnexion}>
              <button type="submit" className="btn btn-clair btn-petit whitespace-nowrap">
                Quitter
              </button>
            </form>
          )}
        </div>

        <div className="px-3 pb-3">
          <Onglets
            etiquette="Filtres serveur"
            actif={onglet}
            onChoisir={setOnglet}
            items={[
              { cle: "a_encaisser", libelle: "À encaisser", icone: HandCoins, nb: aEncaisser.length, accent: "ambre", alerte: true },
              { cle: "a_servir", libelle: "À servir", icone: BellRing, nb: aServir.length, accent: "terracotta", alerte: true },
              { cle: "a_retirer", libelle: "À retirer", icone: ShoppingBag, nb: aRetirer.length, accent: "foret", alerte: true },
              { cle: "en_cuisine", libelle: "En cuisine", icone: ChefHat, nb: enCuisine.length, accent: "ardoise" },
              { cle: "servies", libelle: "Servies", icone: CircleCheckBig, nb: servies.length, accent: "ardoise" },
            ]}
          />
        </div>
      </header>

      {!sonActif && (
        <p className="mx-3 mt-3 flex items-center justify-center gap-2 rounded-xl bg-ambre-clair px-4 py-2 text-center text-sm font-semibold text-ambre">
          <BellRing size={16} className="shrink-0" aria-hidden /> Activez le son pour être prévenu d&apos;un cash à encaisser ou d&apos;un plat prêt.
        </p>
      )}
      {erreur && (
        <p className="mx-3 mt-3 rounded-xl bg-rouge-clair px-4 py-2 text-center text-sm font-semibold text-rouge" role="alert">
          {erreur}
        </p>
      )}

      {onglet === "a_encaisser" && aEncaisser.length > 0 && (
        <p className="mx-3 mt-3 rounded-xl bg-white px-4 py-2.5 text-sm text-encre-doux ring-1 ring-beige-fonce">
          <b className="text-foret-fonce">Encaissez à la table</b> : la cuisine ne commence une commande en espèces qu&apos;une fois votre encaissement validé.
        </p>
      )}
      {aRetirer.length > 0 && onglet !== "a_retirer" && (
        <button type="button" onClick={() => setOnglet("a_retirer")} className="mx-3 mt-3 flex w-[calc(100%-1.5rem)] items-center justify-between gap-2 rounded-xl bg-ciel px-4 py-2.5 text-left font-semibold text-white shadow">
          <span className="flex items-center gap-2">
            <ShoppingBag size={18} aria-hidden /> {aRetirer.length} commande{aRetirer.length > 1 ? "s" : ""} à distance prête{aRetirer.length > 1 ? "s" : ""} au comptoir
          </span>
          <span className="shrink-0 whitespace-nowrap underline">Voir →</span>
        </button>
      )}
      {aServir.length > 0 && onglet !== "a_servir" && (
        <button
          type="button"
          onClick={() => setOnglet("a_servir")}
          className="pulsation mx-3 mt-3 flex w-[calc(100%-1.5rem)] items-center justify-between gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-left font-semibold text-white shadow"
        >
          <span className="flex items-center gap-2">
            <BellRing size={18} aria-hidden /> {aServir.length} commande{aServir.length > 1 ? "s" : ""} prête{aServir.length > 1 ? "s" : ""} à apporter en salle
          </span>
          <span className="shrink-0 whitespace-nowrap underline">Voir →</span>
        </button>
      )}

      <main className="p-3">
        {listeAffichee.length === 0 ? (
          <div className="carte mt-4 p-10 text-center text-encre-doux">
            <p className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-foret-clair text-foret" aria-hidden>
              {onglet === "a_encaisser" ? <HandCoins size={26} /> : onglet === "a_retirer" ? <ShoppingBag size={26} /> : onglet === "a_servir" ? <Utensils size={26} /> : onglet === "en_cuisine" ? <ChefHat size={26} /> : <CircleCheckBig size={26} />}
            </p>
            <p className="mt-3 text-lg font-semibold text-foret-fonce">
              {onglet === "a_encaisser"
                ? "Aucun paiement en espèces à encaisser"
                : onglet === "a_servir"
                  ? "Tous les plats prêts ont été servis"
                  : onglet === "a_retirer"
                    ? "Aucune commande à distance en attente de retrait"
                    : onglet === "en_cuisine"
                    ? "Rien en préparation pour le moment"
                    : "Aucune commande servie récemment"}
            </p>
            {onglet === "a_servir" && <p className="mt-1 text-sm">Dès que la cuisine marque un plat « prêt », il apparaît ici avec une alerte.</p>}
            {onglet === "a_retirer" && <p className="mt-1 text-sm">Les commandes passées à distance sont à remettre au comptoir.</p>}
          </div>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {listeAffichee.map((c) => (
              <CarteServeur
                key={c.id}
                commande={c}
                devise={devise}
                minutes={minutesDepuis(c.creeLe, maintenant)}
                occupee={enCours === c.id}
                autresClients={c.statut === "servie" ? [] : autresSurTable(c)}
                onEncaisser={() => encaisser(c)}
                onServir={() => agir(c.id, { action: "statut", statut: "servie" })}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function CarteServeur({
  commande: c,
  devise,
  minutes,
  occupee,
  autresClients,
  onEncaisser,
  onServir,
}: {
  commande: CommandeDto;
  devise: string;
  minutes: number;
  occupee: boolean;
  autresClients: string[];
  onEncaisser: () => void;
  onServir: () => void;
}) {
  const aEncaisser = peutEncaisserCash(c);
  const estPrete = c.statut === "prete";
  const attenteMobileMoney = (c.statut === "nouvelle" && (c.statutPaiement === "mm_en_attente" || c.statutPaiement === "echoue")) || false;

  return (
    <article
      className={`carte anim-entree flex flex-col border-t-[6px] ${
        c.aEmporter ? "border-t-ciel ring-2 ring-ciel/25" : aEncaisser ? "border-t-ambre" : estPrete ? "pulsation border-t-terracotta" : c.statut === "servie" ? "border-t-encre-doux opacity-80" : "border-t-foret-moyen"
      }`}
      aria-busy={occupee}
    >
      <div className="flex items-start justify-between gap-2 px-3.5 pt-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-encre-doux">
            N° {c.numero}
            {c.aEmporter && <BadgeDistance compact />}
            {c.estSimulee && <BadgeDemo />}
          </p>
          <p className="mt-0.5 flex items-center gap-2">
            <span className={`font-display leading-none font-semibold whitespace-nowrap text-foret-fonce ${c.aEmporter ? "text-2xl" : "text-3xl"}`}>{libelleTable(c)}</span>
            <PastilleRepere repere={c.repere} />
          </p>
          {c.nomClient && (
            <p className="mt-1">
              <BadgeRepere repere={null} nom={c.nomClient} />
            </p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <p className="flex items-center justify-end gap-1 text-sm font-semibold">
            <Clock size={14} aria-hidden /> {formatHeure(c.creeLe)}
          </p>
          <p className="text-xs text-encre-doux">il y a {minutes} min</p>
        </div>
      </div>

      {autresClients.length > 0 && (
        <p className="mx-3.5 mt-2.5 rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800">
          Même table : aussi {autresClients.join(", ")} - servez le bon client.
        </p>
      )}

      <ul className="space-y-1 px-3.5 py-2.5 text-base">
        {c.lignes.map((l) => (
          <li key={l.id} className="flex gap-2 leading-tight">
            <b className="min-w-7 shrink-0 text-terracotta">{l.quantite} ×</b>
            <span className="min-w-0 flex-1 break-words">{l.nom}</span>
          </li>
        ))}
      </ul>

      {c.note && <p className="mx-3.5 mb-2 rounded-lg bg-ambre-clair px-3 py-1.5 text-xs font-semibold break-words text-ambre">Remarque : {c.note}</p>}

      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-beige px-3.5 py-2.5 text-sm">
        <BadgePaiement mode={c.modePaiement} statut={c.statutPaiement} />
        <span className="ml-auto font-semibold text-foret-fonce">{formatFCFA(c.total, devise)}</span>
      </div>

      <div className="grid gap-2 p-3.5 pt-1">
        {aEncaisser && (
          <>
            <BoutonAction icone={HandCoins} variante="accent" disabled={occupee} onClick={onEncaisser}>
              Encaisser {formatFCFA(c.total, devise)}
            </BoutonAction>
            <p className="text-center text-xs text-encre-doux">La cuisine démarre dès que vous avez encaissé.</p>
          </>
        )}
        {estPrete && (
          <BoutonAction icone={Utensils} variante="primaire" disabled={occupee} onClick={onServir}>
            {c.aEmporter ? "Remise au comptoir" : "Marquer comme servie"}
          </BoutonAction>
        )}
        {attenteMobileMoney && (
          <p className="flex items-center gap-2 rounded-xl bg-ciel-clair px-3 py-2.5 text-xs font-semibold text-ciel">
            <Hourglass size={15} className="shrink-0" aria-hidden /> En attente du paiement Mobile Money du client.
          </p>
        )}
        {!aEncaisser && !estPrete && !attenteMobileMoney && c.statut !== "servie" && (
          <p className="flex items-center gap-2 rounded-xl bg-beige px-3 py-2.5 text-xs font-semibold text-encre-doux">
            <ChefHat size={15} className="shrink-0" aria-hidden /> {c.statut === "nouvelle" ? "Payée : la cuisine va commencer." : "En préparation en cuisine."}
          </p>
        )}
        {c.statut === "servie" && (
          <p className="flex items-center gap-2 rounded-xl bg-beige px-3 py-2.5 text-xs font-semibold text-encre-doux">
            <CircleCheckBig size={15} className="shrink-0 text-foret" aria-hidden /> {c.aEmporter ? "Retirée au comptoir" : "Servie"}{c.recueParClient ? " · le client confirme l'avoir reçue ✓" : ""}
          </p>
        )}
      </div>
    </article>
  );
}
