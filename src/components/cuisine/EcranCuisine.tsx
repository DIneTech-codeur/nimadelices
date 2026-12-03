"use client";

/**
 * Écran cuisine : 4 colonnes (Nouvelles, En préparation, Prêtes, Servies), compteurs,
 * alerte sonore discrète, plein écran, actualisation toutes les 4 secondes.
 *
 * Règles de service :
 *  - « payer d'abord » : une commande non payée est VERROUILLÉE ; elle se débloque
 *    toute seule (et la cuisine est alertée) dès que le serveur a encaissé le cash
 *    ou que le Mobile Money est confirmé ;
 *  - la cuisine ne quitte jamais ses fourneaux : pas d'encaissement ;
 *  - la cuisine marque « prête » et passe le plat au serveur, qui marque « servie ».
 */
import {
  BellRing,
  ChefHat,
  CircleCheckBig,
  Clock,
  ShoppingBag,
  Flame,
  Inbox,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BadgeDistance } from "@/components/ui/BadgeDistance";
import { BadgeDemo, BadgePaiement, BadgeRepere, PastilleRepere } from "@/components/ui/Badges";
import { BoutonAction } from "@/components/ui/BoutonAction";
import { Onglets } from "@/components/ui/Onglets";
import { libelleTable } from "@/lib/commandes/libelles";
import { attentePaiement, peutDemarrerPreparation, type AttentePaiement, type StatutCommande } from "@/lib/commandes/statuts";
import { formatHeure, minutesDepuis } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";
import type { CommandeDto } from "@/lib/types";

type Action = { action: "statut"; statut: StatutCommande };
type Colonne = "nouvelle" | "en_preparation" | "prete" | "servie";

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

const COLONNES = [
  { statut: "nouvelle", titre: "Nouvelles commandes", court: "Nouvelles", icone: Inbox, accent: "terracotta", entete: "bg-terracotta text-white" },
  { statut: "en_preparation", titre: "En préparation", court: "En préparation", icone: Flame, accent: "ambre", entete: "bg-ambre text-white" },
  { statut: "prete", titre: "Commandes prêtes", court: "Prêtes", icone: BellRing, accent: "foret", entete: "bg-foret-moyen text-white" },
  { statut: "servie", titre: "Commandes servies", court: "Servies", icone: CircleCheckBig, accent: "ardoise", entete: "bg-encre-doux text-white" },
] as const;

const MESSAGES_ATTENTE: Record<AttentePaiement, { titre: string; detail: string }> = {
  cash: {
    titre: "En attente d'encaissement",
    detail: "Le serveur encaisse les espèces à la table. Vous pourrez commencer dès que c'est fait.",
  },
  mobile_money: {
    titre: "En attente du paiement Mobile Money",
    detail: "Le client termine son paiement. La commande se débloque toute seule.",
  },
  echoue: {
    titre: "Paiement Mobile Money échoué",
    detail: "En attente d'un nouveau paiement ou d'un règlement en espèces.",
  },
};

/** Alerte discrète : deux notes douces (pas de sirène). */
function jouerBip(ctx: AudioContext) {
  [660, 880].forEach((frequence, i) => {
    const t = ctx.currentTime + i * 0.22;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = frequence;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.38);
  });
}

export function EcranCuisine({ slug, restaurantNom, devise, initiales, heureServeur, estPatron, actionDeconnexion }: Props) {
  const router = useRouter();
  const [commandes, setCommandes] = useState<CommandeDto[]>(initiales);
  const [maintenant, setMaintenant] = useState(heureServeur);
  const [colonne, setColonne] = useState<Colonne>("nouvelle");
  const [sonActif, setSonActif] = useState(false);
  const [reseauFaible, setReseauFaible] = useState(false);
  const [enCours, setEnCours] = useState<number | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [pleinEcran, setPleinEcran] = useState(false);
  const [arrivees, setArrivees] = useState<number[]>([]);

  // Commandes déjà « à préparer » (payées) : l'alerte retentit quand une NOUVELLE s'ajoute,
  // y compris une commande en espèces qui vient d'être encaissée par le serveur.
  const aPreparerConnues = useRef<Set<number>>(new Set(initiales.filter(peutDemarrerPreparation).map((c) => c.id)));
  const audioRef = useRef<AudioContext | null>(null);
  const sonRef = useRef(false);

  useEffect(() => {
    sonRef.current = sonActif;
  }, [sonActif]);

  /* Activation du son : l'AudioContext doit être créé lors d'un geste (obligatoire sur mobile). */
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
    jouerBip(audioRef.current);
    setSonActif(true);
  }

  /* ------------------------------ Polling ------------------------------ */
  useEffect(() => {
    let actif = true;
    const charger = async () => {
      try {
        const reponse = await fetch("/api/cuisine/commandes", { cache: "no-store" });
        if (reponse.status === 401) {
          router.refresh(); // session expirée → le serveur réaffiche le formulaire de code
          return;
        }
        if (!reponse.ok) throw new Error("Réponse invalide");
        const donnees = (await reponse.json()) as { commandes: CommandeDto[]; heureServeur: number };
        if (!actif) return;

        const nouvelles = donnees.commandes.filter((c) => peutDemarrerPreparation(c) && !aPreparerConnues.current.has(c.id));
        donnees.commandes.filter(peutDemarrerPreparation).forEach((c) => aPreparerConnues.current.add(c.id));
        if (nouvelles.length > 0) {
          setArrivees((prec) => [...prec, ...nouvelles.map((c) => c.id)]);
          if (sonRef.current && audioRef.current) jouerBip(audioRef.current);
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

  /* ---------------------------- Plein écran ---------------------------- */
  useEffect(() => {
    const surChangement = () => setPleinEcran(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", surChangement);
    return () => document.removeEventListener("fullscreenchange", surChangement);
  }, []);

  function basculerPleinEcran() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  /* ------------------------------ Actions ------------------------------ */
  async function agir(id: number, corps: Action) {
    if (enCours !== null) return;
    setEnCours(id);
    setErreur(null);
    try {
      const reponse = await fetch(`/api/cuisine/commandes/${id}`, {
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

  /* ------------------------------ Colonnes ------------------------------ */
  const parStatut = (statut: Colonne) => {
    const liste = commandes.filter((c) => c.statut === statut);
    if (statut === "servie") return [...liste].sort((a, b) => b.misAJourLe.localeCompare(a.misAJourLe)).slice(0, 12);
    if (statut === "nouvelle") {
      // À préparer d'abord (payées), les commandes verrouillées ensuite ; ancienneté dans chaque groupe.
      return [...liste].sort(
        (a, b) =>
          Number(!peutDemarrerPreparation(a)) - Number(!peutDemarrerPreparation(b)) ||
          Number(!a.aEmporter) - Number(!b.aEmporter), // commandes à distance en tête de file
      );
    }
    return liste;
  };

  const nbAPreparer = commandes.filter(peutDemarrerPreparation).length;
  const nbVerrouillees = commandes.filter((c) => attentePaiement(c) !== null).length;
  const actives = commandes.filter((c) => c.statut !== "servie" && c.statut !== "annulee");
  /** Autres clients de la même table SUR PLACE (jamais de mélange avec les commandes à distance). */
  const autresSurTable = (c: CommandeDto) =>
    c.aEmporter
      ? []
      : actives.filter((x) => !x.aEmporter && x.tableNumero === c.tableNumero && x.id !== c.id).map((x) => x.repere ?? `N° ${x.numero}`);
  const nbDistance = actives.filter((c) => c.aEmporter).length;

  useEffect(() => {
    document.title = nbAPreparer > 0 ? `(${nbAPreparer}) Cuisine · ${restaurantNom}` : `Cuisine · ${restaurantNom}`;
  }, [nbAPreparer, restaurantNom]);

  return (
    <div className="min-h-dvh bg-beige">

      <header className="sticky top-0 z-20 bg-foret-fonce text-white shadow-lg">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/12 ring-1 ring-white/15" aria-hidden>
            <ChefHat size={22} />
          </span>
          <div className="mr-auto min-w-0 leading-tight">
            <p className="text-xs font-semibold tracking-wide text-white/60 uppercase">Espace cuisine</p>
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

        {/* Onglets des colonnes : smartphone (< 768 px) */}
        <div className="px-3 pb-3 md:hidden">
          <Onglets
            etiquette="Colonnes"
            actif={colonne}
            onChoisir={setColonne}
            items={COLONNES.map((c) => ({
              cle: c.statut,
              libelle: c.court,
              icone: c.icone,
              accent: c.accent,
              nb: commandes.filter((x) => x.statut === c.statut).length,
              alerte: c.statut === "nouvelle" && nbAPreparer > 0,
            }))}
          />
        </div>
      </header>

      {!sonActif && (
        <p className="mx-3 mt-3 flex items-center justify-center gap-2 rounded-xl bg-ambre-clair px-4 py-2 text-center text-sm font-semibold text-ambre">
          <BellRing size={16} className="shrink-0" aria-hidden /> Appuyez sur « Activer le son » pour être prévenu quand une commande est à préparer.
        </p>
      )}
      {nbDistance > 0 && (
        <p className="mx-3 mt-3 flex items-center justify-center gap-2 rounded-xl bg-ciel-clair px-4 py-2 text-center text-sm font-semibold text-ciel">
          <ShoppingBag size={15} aria-hidden />
          {nbDistance} commande{nbDistance > 1 ? "s" : ""} à distance en cours : retrait au comptoir, pas de table à servir.
        </p>
      )}
      {nbVerrouillees > 0 && (
        <p className="mx-3 mt-3 flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-center text-sm font-semibold text-encre-doux ring-1 ring-beige-fonce">
          <Lock size={15} className="shrink-0" aria-hidden />
          {nbVerrouillees} commande{nbVerrouillees > 1 ? "s" : ""} en attente de paiement : débloquée{nbVerrouillees > 1 ? "s" : ""} dès que le serveur a encaissé.
        </p>
      )}
      {erreur && (
        <p className="mx-3 mt-3 rounded-xl bg-rouge-clair px-4 py-2 text-center text-sm font-semibold text-rouge" role="alert">
          {erreur}
        </p>
      )}

      {/* 1 col (smartphone, onglets) → 2×2 (tablettes) → 4 cols (≥ 1280 px) */}
      <main className="grid gap-4 p-3 md:grid-cols-2 md:items-start xl:grid-cols-[repeat(4,minmax(0,1fr))]">
        {COLONNES.map((c) => {
          const liste = parStatut(c.statut);
          const total = commandes.filter((x) => x.statut === c.statut).length;
          return (
            <section key={c.statut} className={`${colonne === c.statut ? "block" : "hidden"} md:block`} aria-label={c.titre}>
              <h2 className={`mb-3 hidden items-center justify-between rounded-xl px-4 py-2.5 text-base font-semibold shadow-sm md:flex ${c.entete}`}>
                {c.titre}
                <span className="flex items-center gap-1.5">
                  {c.statut === "nouvelle" && nbVerrouillees > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-2 py-0.5 text-xs" title="En attente de paiement">
                      <Lock size={11} aria-hidden /> {nbVerrouillees}
                    </span>
                  )}
                  <span className="rounded-full bg-black/20 px-2.5 py-0.5 text-sm">{total}</span>
                </span>
              </h2>
              <div className="space-y-3">
                {liste.length === 0 && (
                  <p className="rounded-xl border border-dashed border-beige-fonce bg-white/60 px-4 py-8 text-center text-sm text-encre-doux">
                    {c.statut === "nouvelle" ? "Aucune nouvelle commande" : "Rien ici pour le moment"}
                  </p>
                )}
                {liste.map((cmd) => (
                  <CarteCommande
                    key={cmd.id}
                    commande={cmd}
                    devise={devise}
                    maintenant={maintenant}
                    occupee={enCours === cmd.id}
                    nouvelle={peutDemarrerPreparation(cmd) && (arrivees.includes(cmd.id) || minutesDepuis(cmd.creeLe, maintenant) < 2)}
                    autresClients={cmd.statut === "servie" ? [] : autresSurTable(cmd)}
                    onAction={(corps) => agir(cmd.id, corps)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}

/* ------------------------------ Carte commande ------------------------------ */

const BORDURE: Record<StatutCommande, string> = {
  nouvelle: "border-t-terracotta",
  en_preparation: "border-t-ambre",
  prete: "border-t-foret-moyen",
  servie: "border-t-encre-doux",
  annulee: "border-t-rouge",
};

function CarteCommande({
  commande: c,
  devise,
  maintenant,
  occupee,
  nouvelle,
  autresClients,
  onAction,
}: {
  commande: CommandeDto;
  devise: string;
  maintenant: number;
  occupee: boolean;
  nouvelle: boolean;
  autresClients: string[];
  onAction: (corps: Action) => void;
}) {
  const minutes = minutesDepuis(c.creeLe, maintenant);
  const attente = attentePaiement(c);
  const couleurAttente = c.statut === "servie" ? "text-encre-doux" : minutes >= 20 ? "text-rouge" : minutes >= 10 ? "text-ambre" : "text-encre-doux";

  function annuler() {
    if (window.confirm(`Annuler la commande n° ${c.numero} (table ${c.tableNumero}${c.repere ? `, client ${c.repere}` : ""}) ?`)) {
      onAction({ action: "statut", statut: "annulee" });
    }
  }

  return (
    <article
      className={`carte anim-entree border-t-[6px] ${c.aEmporter ? "border-t-ciel ring-2 ring-ciel/25" : attente ? "border-t-encre-doux/40" : BORDURE[c.statut]} ${
        nouvelle ? "pulsation" : ""
      } ${c.statut === "servie" ? "opacity-80" : ""}`}
      aria-busy={occupee}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 px-3.5 pt-3 sm:px-4">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-encre-doux">
            N° {c.numero}
            {nouvelle && (
              <span className="badge clignote bg-terracotta text-white">
                <BellRing size={12} aria-hidden /> À PRÉPARER
              </span>
            )}
            {c.aEmporter && <BadgeDistance compact />}
            {c.estSimulee && <BadgeDemo />}
          </p>
          <p className="mt-0.5 flex items-center gap-2">
            <span className={`font-display leading-none font-semibold whitespace-nowrap text-foret-fonce 2xl:text-4xl ${c.aEmporter ? "text-2xl" : "text-3xl"}`}>{libelleTable(c)}</span>
            <PastilleRepere repere={c.repere} />
          </p>
          {c.nomClient && (
            <p className="mt-1">
              <BadgeRepere repere={null} nom={c.nomClient} />
            </p>
          )}
        </div>
        <div className="ml-auto shrink-0 text-right">
          <p className="flex items-center justify-end gap-1 text-base font-semibold sm:text-lg">
            <Clock size={15} aria-hidden /> {formatHeure(c.creeLe)}
          </p>
          <p className={`text-sm font-semibold ${couleurAttente}`}>il y a {minutes} min</p>
        </div>
      </div>

      {autresClients.length > 0 && (
        <p className="mx-3.5 mt-2.5 rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 sm:mx-4">
          Même table : aussi {autresClients.join(", ")} - ne pas mélanger les plats.
        </p>
      )}

      <ul className="space-y-1.5 px-3.5 py-3 text-base sm:px-4 sm:text-lg">
        {c.lignes.map((l) => (
          <li key={l.id} className="flex gap-2 leading-tight">
            <b className="min-w-8 shrink-0 text-terracotta sm:min-w-9">{l.quantite} ×</b>
            <span className="min-w-0 flex-1 break-words">{l.nom}</span>
          </li>
        ))}
      </ul>

      {c.note && (
        <p className="mx-3.5 mb-1 rounded-lg bg-ambre-clair px-3 py-2 text-sm font-semibold break-words text-ambre sm:mx-4 sm:text-base">
          Remarque : {c.note}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 px-3.5 py-3 sm:px-4">
        <BadgePaiement mode={c.modePaiement} statut={c.statutPaiement} />
        <span className="ml-auto text-base font-semibold text-foret-fonce sm:text-lg">{formatFCFA(c.total, devise)}</span>
      </div>

      <div className="grid gap-2 px-3.5 pb-4 sm:px-4">
        {/* Commande non payée : verrouillée, la cuisine attend le serveur */}
        {attente && (
          <div className="rounded-xl bg-beige px-3.5 py-3 ring-1 ring-beige-fonce">
            <p className="flex items-center gap-2 text-sm font-semibold text-encre">
              <Lock size={16} className="shrink-0 text-encre-doux" aria-hidden /> {MESSAGES_ATTENTE[attente].titre}
            </p>
            <p className="mt-1 text-xs text-encre-doux">{MESSAGES_ATTENTE[attente].detail}</p>
          </div>
        )}

        {peutDemarrerPreparation(c) && (
          <BoutonAction icone={Play} variante="primaire" disabled={occupee} onClick={() => onAction({ action: "statut", statut: "en_preparation" })}>
            Commencer la préparation
          </BoutonAction>
        )}
        {c.statut === "en_preparation" && (
          <BoutonAction icone={BellRing} variante="accent" disabled={occupee} onClick={() => onAction({ action: "statut", statut: "prete" })}>
            Marquer comme prête
          </BoutonAction>
        )}
        {c.statut === "prete" && (
          <div className="flex items-center gap-2.5 rounded-xl bg-menthe-clair px-3.5 py-3 text-sm font-semibold text-foret ring-1 ring-foret/15">
            <BellRing size={18} className="shrink-0" aria-hidden />
            <span>{c.aEmporter ? "Prête : à placer au comptoir pour le retrait (le client est prévenu)." : "Prête : le serveur vient la chercher et la sert à la table."}</span>
          </div>
        )}
        {c.statut === "servie" && (
          <p className="flex items-center gap-2 rounded-xl bg-beige px-3.5 py-2.5 text-sm font-semibold text-encre-doux">
            <CircleCheckBig size={16} className="shrink-0 text-foret" aria-hidden />
            {c.aEmporter ? "Retirée au comptoir" : "Servie"}{c.recueParClient ? " · le client confirme l'avoir reçue ✓" : ""}
          </p>
        )}
        {c.statut !== "servie" && c.statut !== "annulee" && (
          <BoutonAction icone={X} variante="fantome" grand={false} disabled={occupee} onClick={annuler} className="text-rouge">
            Annuler la commande
          </BoutonAction>
        )}
      </div>
    </article>
  );
}
