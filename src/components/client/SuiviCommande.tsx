"use client";

/**
 * Page de suivi du client : se met à jour toute seule (polling 4 s).
 *
 * Fin de parcours :
 *  - quand le serveur a apporté la commande (« servie »), le client appuie sur
 *    « J'ai bien reçu ma commande » → page de remerciement, la commande disparaît de
 *    son téléphone et la page se ferme toute seule ;
 *  - s'il part sans appuyer, son suivi se clôt automatiquement quelques minutes après
 *    « servie » (décision prise côté serveur) ;
 *  - cuisine, serveur et patron gardent la commande terminée de leur côté.
 */
import { Ban, BellRing, Check, ChefHat, Hourglass, Inbox, MapPin, PackageCheck, Smartphone, Utensils, Volume2, VolumeX, WifiOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PiedDePage } from "@/components/marque/PiedDePage";
import { BadgeDistance } from "@/components/ui/BadgeDistance";
import { BadgeRepere } from "@/components/ui/Badges";
import { BoutonAction } from "@/components/ui/BoutonAction";
import { jouerMelodieClient } from "@/lib/client/son-fin";
import { libelleRetrait } from "@/lib/commandes/libelles";
import { commandeTermineePourClient, etapesClient, indexEtape, type StatutCommande } from "@/lib/commandes/statuts";
import { DELAI_CLOTURE_SUIVI_MIN } from "@/lib/commandes/suivi-client";
import { formatFCFA } from "@/lib/format";
import type { CommandeDto, SuiviClientDto } from "@/lib/types";

type Props = {
  slug: string;
  restaurantNom: string;
  logo: string | null;
  devise: string;
  token: string;
  initiale: SuiviClientDto;
  whatsappLien: string | null;
};

const ICONES: Record<StatutCommande, typeof Inbox> = {
  nouvelle: Inbox,
  en_preparation: ChefHat,
  prete: BellRing,
  servie: Utensils,
  annulee: Ban,
};

/** Précision affichée sous l'étape « Nouvelle commande », selon l'état du paiement. */
function detailNouvelle(c: CommandeDto): string {
  if (c.statutPaiement === "cash_a_payer") return "Un serveur passe à votre table encaisser vos espèces. La cuisine démarre juste après.";
  if (c.statutPaiement === "mm_en_attente" || c.statutPaiement === "echoue") return "En attente de votre paiement Mobile Money pour lancer la préparation.";
  return "Paiement reçu : la cuisine va commencer votre commande.";
}

export function SuiviCommande({ slug, restaurantNom, logo, devise, token, initiale, whatsappLien }: Props) {
  const [vue, setVue] = useState<SuiviClientDto>(initiale);
  const [reseauFaible, setReseauFaible] = useState(false);
  const [bascule, setBascule] = useState<"repos" | "en_cours" | "erreur">("repos");
  const [reception, setReception] = useState<"repos" | "en_cours" | "erreur">("repos");
  const [sonActif, setSonActif] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const sonRef = useRef(false);
  const statutConnu = useRef(initiale.clos ? "clos" : initiale.commande.statut);

  useEffect(() => {
    sonRef.current = sonActif;
  }, [sonActif]);

  /** Le son doit être débloqué par un geste : indispensable sur iPhone et Android. */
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
      /* appareil qui refuse la lecture : la page reste utilisable */
    }
    jouerMelodieClient(audioRef.current, true); // petit aperçu
    setSonActif(true);
  }

  const clos = vue.clos;
  const id = vue.clos ? vue.id : vue.commande.id;
  const tableNumero = vue.clos ? vue.tableNumero : vue.commande.tableNumero;

  /* Une fois le suivi clos : la commande « s'efface » du téléphone (plus de bandeau sur le menu). */
  useEffect(() => {
    if (!clos) return;
    try {
      window.localStorage.removeItem(`derniere:${slug}:${tableNumero}`);
    } catch {
      /* stockage indisponible : sans conséquence */
    }
  }, [clos, slug, tableNumero]);

  /* Actualisation automatique tant que le suivi n'est pas clos. */
  useEffect(() => {
    if (clos) return;
    let actif = true;
    const rafraichir = async () => {
      try {
        const reponse = await fetch(`/api/commandes/${id}?t=${encodeURIComponent(token)}`, { cache: "no-store" });
        if (!reponse.ok) throw new Error("Réponse invalide");
        const donnees = (await reponse.json()) as SuiviClientDto;
        if (actif) {
          // Mélodie PROPRE AU CLIENT, une seule fois, quand la commande devient prête ou remise :
          // il peut être en train de faire autre chose, le téléphone posé sur la table.
          if (!donnees.clos) {
            const statut = donnees.commande.statut;
            if (!commandeTermineePourClient(statutConnu.current as StatutCommande) && commandeTermineePourClient(statut)) {
              if (sonRef.current && audioRef.current) jouerMelodieClient(audioRef.current);
              else if ("vibrate" in navigator) navigator.vibrate?.([120, 80, 120]);
            }
            statutConnu.current = statut;
          }
          setVue(donnees);
          setReseauFaible(false);
        }
      } catch {
        if (actif) setReseauFaible(true);
      }
    };
    const minuterie = setInterval(rafraichir, 4000);
    return () => {
      actif = false;
      clearInterval(minuterie);
    };
  }, [id, token, clos]);

  async function appeler(action: "passer_cash" | "recue"): Promise<SuiviClientDto> {
    const reponse = await fetch(`/api/commandes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ t: token, action }),
    });
    if (!reponse.ok) throw new Error("Échec");
    return (await reponse.json()) as SuiviClientDto;
  }

  async function passerEnCash() {
    setBascule("en_cours");
    try {
      setVue(await appeler("passer_cash"));
      setBascule("repos");
    } catch {
      setBascule("erreur");
    }
  }

  async function confirmerReception() {
    if (reception === "en_cours") return;
    setReception("en_cours");
    try {
      setVue(await appeler("recue"));
    } catch {
      setReception("erreur");
    }
  }

  /* ------------------------- Suivi clos : remerciement ------------------------- */
  if (vue.clos) {
    return <PageMerci slug={slug} restaurantNom={restaurantNom} logo={logo} tableNumero={vue.tableNumero} numero={vue.numero} raison={vue.raison} whatsappLien={whatsappLien} />;
  }

  /* ------------------------------- Suivi en cours ------------------------------- */
  const commande = vue.commande;
  const urlPaiement = `/restaurant/${slug}/paiement/${commande.id}?t=${encodeURIComponent(token)}`;
  const annulee = commande.statut === "annulee";
  const servie = commande.statut === "servie";
  const etapeCourante = indexEtape(commande.statut);

  return (
    <div className="mx-auto min-h-dvh max-w-2xl">
      <header className="entete-foret px-4 pt-5 pb-5 text-white sm:px-5 sm:pt-6 sm:pb-6">
        <div className="flex items-center gap-3">
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full border border-white/40 bg-beige object-cover" />
          )}
          <p className="min-w-0 truncate text-sm font-semibold tracking-wide text-white/75 uppercase">{restaurantNom}</p>
        </div>
        <h1 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">Commande n° {commande.numero}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p className="inline-flex items-center gap-2 rounded-full bg-beige-clair px-4 py-1.5 font-semibold text-foret-fonce">
            <MapPin size={16} aria-hidden /> {libelleRetrait(commande)}
          </p>
          {commande.aEmporter ? <BadgeDistance /> : <BadgeRepere repere={commande.repere} nom={commande.nomClient} />}
          {commande.aEmporter && commande.nomClient && <BadgeRepere repere={null} nom={commande.nomClient} />}
        </div>
        {commande.aEmporter && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-white/12 px-3 py-2.5 ring-1 ring-white/20">
            <p className="min-w-0 flex-1 text-xs text-white/90">
              Commande à distance : une mélodie vous préviendra quand elle sera prête à retirer au comptoir.
            </p>
            <button
              type="button"
              onClick={basculerSon}
              className={`btn btn-petit whitespace-nowrap ${sonActif ? "bg-menthe-clair text-foret" : "bg-beige-clair text-foret-fonce"}`}
              aria-pressed={sonActif}
            >
              {sonActif ? <Volume2 size={15} aria-hidden /> : <VolumeX size={15} aria-hidden />}
              {sonActif ? "Son activé" : "Activer le son"}
            </button>
          </div>
        )}
        {commande.repere && (
          <p className="mt-2 text-xs text-white/75">
            Votre repère à cette table : <b>client {commande.repere}</b>. Le serveur vous apporte uniquement vos plats, même si d&apos;autres personnes commandent avec vous.
          </p>
        )}
      </header>

      <main className="space-y-4 px-4 pt-4">
        {!sonActif && !commandeTermineePourClient(commande.statut) && (
          <button type="button" onClick={basculerSon} className="btn btn-secondaire w-full" aria-pressed={sonActif}>
            <Volume2 size={18} aria-hidden /> Activer le son de fin de commande
          </button>
        )}
        {reseauFaible && (
          <p className="flex items-center gap-2 rounded-xl bg-ambre-clair px-4 py-3 text-sm font-semibold text-ambre" role="status">
            <WifiOff size={16} aria-hidden /> Réseau faible, nous réessayons automatiquement…
          </p>
        )}

        {annulee ? (
          <section className="carte border-rouge/40 p-6 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-rouge-clair text-rouge">
              <Ban size={26} aria-hidden />
            </span>
            <h2 className="mt-3 font-display text-2xl font-semibold text-rouge">Commande annulée</h2>
            <p className="mt-1 text-encre-doux">Adressez-vous au serveur pour en savoir plus.</p>
          </section>
        ) : (
          <section className="carte p-4" aria-label="Avancement de la commande">
            <ol className="space-y-2.5">
              {etapesClient(commande.aEmporter).map((etape, index) => {
                const faite = index < etapeCourante || (index === etapeCourante && servie);
                const enCours = index === etapeCourante && !faite;
                const Icone = ICONES[etape.statut];
                const detail = etape.statut === "nouvelle" ? detailNouvelle(commande) : etape.detail;
                return (
                  <li
                    key={etape.statut}
                    className={`flex items-center gap-4 rounded-xl px-4 py-3 transition ${
                      enCours ? "bg-terracotta-clair" : faite ? "bg-foret-clair" : "bg-beige/60 opacity-60"
                    }`}
                    aria-current={enCours ? "step" : undefined}
                  >
                    <span
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${
                        enCours ? "pulsation bg-terracotta text-white" : faite ? "bg-foret text-white" : "bg-white text-encre-doux"
                      }`}
                      aria-hidden
                    >
                      {faite ? <Check size={22} /> : <Icone size={22} />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-lg font-semibold">{etape.titre}</p>
                      {enCours && <p className="text-sm text-encre-doux">{detail}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {/* Réception : visible dès que le serveur a apporté la commande */}
        {servie && (
          <section className="carte anim-entree border-foret/30 bg-foret-clair/60 p-4 text-center">
            <p className="font-display text-xl font-semibold text-foret-fonce">
              {commande.aEmporter ? "Votre commande est prête au comptoir" : "Votre commande est arrivée à votre table"}
            </p>
            <p className="mt-1 text-sm text-encre-doux">Appuyez quand vous avez bien tout reçu : cette page se fermera et le restaurant sera prévenu.</p>
            <BoutonAction icone={PackageCheck} variante="accent" enCours={reception === "en_cours"} onClick={confirmerReception} className="mt-3">
              {commande.aEmporter ? "J'ai récupéré ma commande" : "J'ai bien reçu ma commande"}
            </BoutonAction>
            {reception === "erreur" && <p className="mt-2 text-sm font-semibold text-rouge">Le réseau est faible : réessayez dans un instant.</p>}
            <p className="mt-3 text-xs text-encre-doux">Sans action de votre part, ce suivi se ferme tout seul dans {DELAI_CLOTURE_SUIVI_MIN} minutes.</p>
          </section>
        )}

        {/* Paiement */}
        <section className="carte p-4">
          <h2 className="font-semibold text-foret-fonce">Paiement</h2>
          {commande.statutPaiement === "cash_a_payer" && (
            <p className="mt-1">
              À régler <b>en espèces</b> au serveur, à votre table : <b>{formatFCFA(commande.total, devise)}</b>. La cuisine commence dès que le paiement est encaissé.
            </p>
          )}
          {commande.statutPaiement === "cash_paye" && <p className="mt-1 font-semibold text-foret">Payé en espèces. Merci !</p>}
          {commande.statutPaiement === "mm_paye" && <p className="mt-1 font-semibold text-foret">Payé par Mobile Money. Merci !</p>}
          {commande.statutPaiement === "mm_en_attente" && !annulee && (
            <div className="mt-2 space-y-3">
              <p className="flex items-start gap-2">
                <Hourglass size={18} className="mt-0.5 shrink-0 text-ciel" aria-hidden />
                <span>Paiement Mobile Money en attente : {formatFCFA(commande.total, devise)}. La cuisine commence dès qu&apos;il est confirmé.</span>
              </p>
              <Link href={urlPaiement} className="btn btn-accent w-full">
                <Smartphone size={18} aria-hidden /> Payer maintenant
              </Link>
            </div>
          )}
          {commande.statutPaiement === "echoue" && !annulee && (
            <div className="mt-2 space-y-3">
              <p className="font-semibold text-rouge">Le paiement Mobile Money n&apos;a pas abouti.</p>
              <Link href={urlPaiement} className="btn btn-accent w-full">
                <Smartphone size={18} aria-hidden /> Réessayer Mobile Money
              </Link>
              <button type="button" onClick={passerEnCash} disabled={bascule === "en_cours"} className="btn btn-primaire w-full">
                Payer en espèces au serveur
              </button>
              {bascule === "erreur" && <p className="text-sm text-rouge">Impossible pour le moment. Réessayez.</p>}
            </div>
          )}
        </section>

        {/* Récapitulatif */}
        <section className="carte p-4">
          <h2 className="font-semibold text-foret-fonce">Récapitulatif</h2>
          <ul className="mt-2 divide-y divide-beige">
            {commande.lignes.map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-3 py-2">
                <span className="min-w-0 flex-1 break-words">
                  <b>{l.quantite} ×</b> {l.nom}
                  <span className="block text-xs text-encre-doux">{formatFCFA(l.prix, devise)} l&apos;unité</span>
                </span>
                <span className="shrink-0 font-semibold">{formatFCFA(l.prix * l.quantite, devise)}</span>
              </li>
            ))}
          </ul>
          {commande.note && <p className="mt-2 rounded-lg bg-beige px-3 py-2 text-sm break-words">Remarque : {commande.note}</p>}
          <p className="mt-3 flex flex-wrap justify-between gap-2 border-t border-beige pt-3 text-xl font-semibold">
            <span>Total</span>
            <span className="text-terracotta">{formatFCFA(commande.total, devise)}</span>
          </p>
        </section>

        {!servie && (
          <Link href={`/restaurant/${slug}/table/${commande.tableNumero}`} className="btn btn-secondaire w-full">
            Commander autre chose
          </Link>
        )}
      </main>
      <PiedDePage whatsappLien={whatsappLien} />
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/*  Page de remerciement (fermeture automatique)                              */
/* ------------------------------------------------------------------------ */

const DELAI_FERMETURE_MS = 6000;

function PageMerci({
  slug,
  restaurantNom,
  logo,
  tableNumero,
  numero,
  raison,
  whatsappLien,
}: {
  slug: string;
  restaurantNom: string;
  logo: string | null;
  tableNumero: number;
  numero: string;
  raison: "recue" | "expiree" | "annulee";
  whatsappLien: string | null;
}) {
  const [fermetureImpossible, setFermetureImpossible] = useState(false);
  const annulee = raison === "annulee";

  /* Fermeture automatique. Un navigateur ne peut fermer par script qu'un onglet ouvert par script :
     si la fermeture est refusée, on le dit simplement au client (« vous pouvez fermer cette page »). */
  useEffect(() => {
    const minuterie = setTimeout(() => {
      window.close();
      setFermetureImpossible(true);
    }, DELAI_FERMETURE_MS);
    return () => clearTimeout(minuterie);
  }, []);

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <main className="grid min-h-[80dvh] place-items-center px-4 py-10">
        <section className="carte anim-entree w-full overflow-hidden text-center">
          <div className="entete-foret px-5 pt-8 pb-10 text-white">
            {logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" width={56} height={56} className="mx-auto mb-3 h-14 w-14 rounded-full border-2 border-white/40 bg-beige object-cover" />
            )}
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white/15 ring-1 ring-white/30" aria-hidden>
              {annulee ? <Ban size={30} /> : <PackageCheck size={30} />}
            </span>
          </div>
          <div className="-mt-5 px-5 pb-6">
            <div className="mx-auto max-w-xs rounded-2xl bg-white px-4 py-3 shadow-[var(--shadow-doux)] ring-1 ring-beige-fonce/60">
              <h1 className="font-display text-2xl font-semibold text-foret-fonce">{annulee ? "Commande annulée" : "Merci pour votre visite !"}</h1>
              <p className="mt-1 text-sm text-encre-doux">
                {annulee
                  ? `La commande n° ${numero} (table ${tableNumero}) a été annulée. Le serveur reste à votre disposition.`
                  : `Votre commande n° ${numero} (table ${tableNumero}) est terminée. Bon appétit et à très bientôt chez ${restaurantNom}.`}
              </p>
            </div>

            <div className="mx-auto mt-5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-beige" aria-hidden>
              <div className="barre-fermeture h-full w-full rounded-full bg-terracotta" style={{ animationDuration: `${DELAI_FERMETURE_MS}ms` }} />
            </div>
            <p className="mt-2 text-xs text-encre-doux" role="status" aria-live="polite">
              {fermetureImpossible ? "Vous pouvez maintenant fermer cette page." : "Cette page se ferme automatiquement…"}
            </p>

            <Link href={`/restaurant/${slug}/table/${tableNumero}`} className="btn btn-secondaire mt-5 w-full">
              Commander à nouveau
            </Link>
          </div>
        </section>
      </main>
      <PiedDePage whatsappLien={whatsappLien} />
    </div>
  );
}
