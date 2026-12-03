"use client";

/**
 * Espace client (mobile first) : menu par catégories avec photos, panier persistant
 * dans le téléphone, récapitulatif, choix du paiement et envoi anti-doublon.
 */
import { Banknote, ChevronLeft, MapPin, Minus, Plus, ReceiptText, Search, ShoppingBag, ShoppingBasket, Smartphone, WifiOff, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { PiedDePage } from "@/components/marque/PiedDePage";
import type { ModePaiement } from "@/lib/commandes/statuts";
import { formatFCFA, pluriel } from "@/lib/format";
import { useStockageLocal } from "@/lib/hooks/useStockageLocal";
import type { CategorieClient, PlatClient } from "@/lib/types";

type Props = {
  restaurant: {
    slug: string;
    nom: string;
    logo: string | null;
    slogan: string | null;
    description: string | null;
    devise: string;
  };
  tableNumero: number;
  /** Commande à distance (à emporter) : pas de table, paiement Mobile Money uniquement. */
  distance?: boolean;
  /** Informations de retrait affichées au client à distance. */
  infosRetrait?: string | null;
  categories: CategorieClient[];
  accepteCash: boolean;
  accepteMobileMoney: boolean;
  whatsappLien: string | null;
  heureServeur: number;
};

type Panier = { clientToken: string; quantites: Record<string, number>; note: string; nom?: string };
type DerniereCommande = { id: number; numero: string; token: string; date: number };
type Envoi =
  | { etat: "repos" }
  | { etat: "en_cours"; mode: ModePaiement }
  | { etat: "erreur"; mode: ModePaiement; message: string; actualiser: boolean };

const PANIER_VIDE: Panier = { clientToken: "", quantites: {}, note: "" };
const QUATRE_HEURES = 4 * 60 * 60 * 1000;

/** Minuscules, sans accents : « Béninoise » = « beninoise » (recherche tolérante). */
function normaliserTexte(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function genererToken(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function MenuClient({ restaurant, tableNumero, distance = false, infosRetrait, categories, accepteCash, accepteMobileMoney, whatsappLien, heureServeur }: Props) {
  const { slug, devise } = restaurant;
  const router = useRouter();
  // Panier et dernière commande séparés entre « sur place » et « à distance ».
  const cleEspace = distance ? "emporter" : String(tableNumero);
  const [panier, setPanier] = useStockageLocal<Panier>(`panier:${slug}:${cleEspace}`, PANIER_VIDE);
  const [derniere, setDerniere] = useStockageLocal<DerniereCommande | null>(`derniere:${slug}:${cleEspace}`, null);
  // À distance : le paiement se fait en ligne, et le client donne un nom pour le retrait.
  const paiementEspeces = distance ? false : accepteCash;
  const paiementEnLigne = distance ? true : accepteMobileMoney;
  const [etape, setEtape] = useState<"menu" | "recap">("menu");
  const [envoi, setEnvoi] = useState<Envoi>({ etat: "repos" });
  const [categorieActive, setCategorieActive] = useState<number>(categories[0]?.id ?? 0);
  const [recherche, setRecherche] = useState("");
  const envoiEnCours = useRef(false);

  const platsParId = useMemo(() => new Map(categories.flatMap((c) => c.plats).map((p) => [p.id, p])), [categories]);

  const lignes = useMemo(
    () =>
      Object.entries(panier.quantites)
        .map(([id, quantite]) => ({ plat: platsParId.get(Number(id)), quantite }))
        .filter((l): l is { plat: PlatClient; quantite: number } => !!l.plat && l.plat.disponible && l.quantite > 0),
    [panier.quantites, platsParId],
  );

  const total = lignes.reduce((s, l) => s + l.plat.prix * l.quantite, 0);
  const nbArticles = lignes.reduce((s, l) => s + l.quantite, 0);
  const commandeRecente = derniere && heureServeur - derniere.date < QUATRE_HEURES ? derniere : null;

  /* Recherche instantanée : tous les mots tapés doivent apparaître dans le nom ou la description. */
  const requete = normaliserTexte(recherche);
  const enRecherche = requete.length > 0;
  const resultats = useMemo(() => {
    if (!enRecherche) return [];
    const mots = requete.split(/\s+/);
    return categories.flatMap((c) => c.plats).filter((plat) => {
      const texte = normaliserTexte(`${plat.nom} ${plat.description ?? ""}`);
      return mots.every((mot) => texte.includes(mot));
    });
  }, [enRecherche, requete, categories]);

  /* Met en évidence la catégorie visible à l'écran. */
  useEffect(() => {
    const sections = categories.map((c) => document.getElementById(`cat-${c.id}`)).filter((s): s is HTMLElement => s !== null);
    if (sections.length === 0) return;
    const observateur = new IntersectionObserver(
      (entrees) => {
        const visible = entrees.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setCategorieActive(Number(visible.target.id.replace("cat-", "")));
      },
      { rootMargin: "-18% 0px -70% 0px" },
    );
    sections.forEach((s) => observateur.observe(s));
    return () => observateur.disconnect();
  }, [categories]);

  function ajuster(platId: number, delta: number) {
    setPanier((prec) => {
      const quantites = { ...prec.quantites };
      const suivant = Math.max(0, Math.min(50, (quantites[platId] ?? 0) + delta));
      if (suivant === 0) delete quantites[platId];
      else quantites[platId] = suivant;
      return { ...prec, clientToken: prec.clientToken || genererToken(), quantites };
    });
  }

  async function envoyer(mode: ModePaiement) {
    if (envoiEnCours.current || lignes.length === 0) return;
    envoiEnCours.current = true;
    setEnvoi({ etat: "en_cours", mode });

    const controleur = new AbortController();
    const minuterie = setTimeout(() => controleur.abort(), 20_000);
    try {
      const token = panier.clientToken || genererToken();
      const reponse = await fetch("/api/commandes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controleur.signal,
        body: JSON.stringify({
          slug,
          ...(distance ? { aEmporter: true } : { tableNumero }),
          lignes: lignes.map((l) => ({ platId: l.plat.id, quantite: l.quantite })),
          note: panier.note.trim() || undefined,
          nomClient: (panier.nom ?? "").trim() || undefined,
          modePaiement: mode,
          clientToken: token,
        }),
      });
      const donnees = (await reponse.json().catch(() => null)) as
        | { ok: true; commandeId: number; numero: string; urlPaiement: string | null }
        | { ok: false; code?: string; message?: string }
        | null;

      if (!reponse.ok || !donnees || !donnees.ok) {
        const code = donnees && !donnees.ok ? donnees.code : undefined;
        setEnvoi({
          etat: "erreur",
          mode,
          message: (donnees && !donnees.ok && donnees.message) || "Le serveur n'a pas pu enregistrer la commande.",
          actualiser: code === "PLAT_INDISPONIBLE" || code === "PLAT_INCONNU" || reponse.status === 400,
        });
        return;
      }

      setDerniere({ id: donnees.commandeId, numero: donnees.numero, token, date: Date.now() });
      setPanier({ ...PANIER_VIDE, nom: panier.nom ?? "" }); // on garde le prénom pour la prochaine commande
      if (donnees.urlPaiement) window.location.assign(donnees.urlPaiement);
      else router.push(`/restaurant/${slug}/commande/${donnees.commandeId}?t=${encodeURIComponent(token)}`);
    } catch {
      setEnvoi({ etat: "erreur", mode, message: "Le réseau est faible. Votre panier est bien gardé.", actualiser: false });
    } finally {
      clearTimeout(minuterie);
      envoiEnCours.current = false;
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-3xl pb-28">
      {/* En-tête : logo, nom, présentation */}
      <header className="entete-foret px-4 pt-5 pb-5 text-white sm:px-5 sm:pt-6 sm:pb-6">
        <div className="flex items-center gap-3 sm:gap-4">
          {restaurant.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={restaurant.logo} alt={`Logo ${restaurant.nom}`} width={64} height={64} className="h-14 w-14 shrink-0 rounded-full border-2 border-white/40 bg-beige object-cover sm:h-16 sm:w-16" />
          ) : (
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-beige font-display text-2xl font-semibold text-foret sm:h-16 sm:w-16 sm:text-3xl">
              {restaurant.nom.charAt(0)}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-2xl leading-tight font-semibold break-words sm:text-3xl">{restaurant.nom}</h1>
            {restaurant.slogan && <p className="text-sm font-semibold tracking-wide text-[#f0b79c]">{restaurant.slogan}</p>}
          </div>
        </div>
        {restaurant.description && <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85">{restaurant.description}</p>}
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-beige-clair px-4 py-2 text-base font-semibold text-foret-fonce shadow-sm sm:text-lg">
          {distance ? <ShoppingBag size={18} aria-hidden /> : <MapPin size={18} aria-hidden />}
          {distance ? "Commande à emporter" : `Table ${tableNumero}`}
        </p>
        {distance && (
          <p className="mt-2 max-w-md text-sm text-white/85">
            {infosRetrait?.trim() || "Commandez maintenant, payez en ligne, puis venez retirer votre commande au restaurant."}{" "}
            Paiement en ligne uniquement (Mobile Money).
          </p>
        )}
      </header>

      {commandeRecente && (
        <Link
          href={`/restaurant/${slug}/commande/${commandeRecente.id}?t=${encodeURIComponent(commandeRecente.token)}`}
          className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-foret/25 bg-foret-clair px-4 py-3 text-sm font-semibold text-foret sm:text-base"
        >
          <span className="flex items-center gap-2">
            <ReceiptText size={18} className="shrink-0" aria-hidden /> Votre commande n° {commandeRecente.numero}
          </span>
          <span className="whitespace-nowrap underline">Voir le suivi →</span>
        </Link>
      )}

      {/* Recherche + catégories (barre fixe en haut) */}
      <div className="sticky top-0 z-20 border-b border-beige-fonce/50 bg-beige-clair/95 backdrop-blur">
        <div className="px-3 pt-3 sm:px-4">
          <label className="relative block">
            <span className="sr-only">Rechercher un plat</span>
            <Search size={20} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-encre-doux" aria-hidden />
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher un plat… (ex : poulet)"
              aria-label="Rechercher un plat"
              enterKeyHint="search"
              autoComplete="off"
              className="champ !pl-11 !pr-11"
            />
            {recherche && (
              <button
                type="button"
                onClick={() => setRecherche("")}
                className="absolute top-1/2 right-2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-encre-doux hover:bg-beige"
                aria-label="Effacer la recherche"
              >
                <X size={18} aria-hidden />
              </button>
            )}
          </label>
        </div>
        {!enRecherche && categories.length > 0 && (
          <nav aria-label="Catégories" className="defilement-x flex gap-2 overflow-x-auto px-3 py-3 sm:px-4">
            {categories.map((c) => (
              <a
                key={c.id}
                href={`#cat-${c.id}`}
                aria-current={categorieActive === c.id ? "true" : undefined}
                className={`btn btn-petit shrink-0 whitespace-nowrap ${categorieActive === c.id ? "btn-primaire" : "bg-white text-encre ring-1 ring-beige-fonce hover:bg-beige"}`}
              >
                {c.nom}
              </a>
            ))}
          </nav>
        )}
      </div>

      {/* Résultats de la recherche */}
      {enRecherche ? (
        <main className="px-3 pt-5 sm:px-4">
          <p className="mb-3 text-sm font-semibold text-encre-doux" aria-live="polite">
            {resultats.length > 0
              ? `${pluriel(resultats.length, "plat trouvé", "plats trouvés")} pour « ${recherche.trim()} »`
              : `Aucun plat trouvé pour « ${recherche.trim()} »`}
          </p>
          {resultats.length === 0 ? (
            <div className="carte p-8 text-center">
              <p className="text-4xl" aria-hidden>
                🔍
              </p>
              <p className="mt-2 font-semibold">Ce plat n&apos;est pas au menu pour le moment.</p>
              <p className="mt-1 text-sm text-encre-doux">Essayez un autre mot, par exemple « poulet », « riz » ou « bissap ».</p>
              <button type="button" onClick={() => setRecherche("")} className="btn btn-doux mt-4">
                Voir tout le menu
              </button>
            </div>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {resultats.map((plat) => (
                <li key={plat.id}>
                  <CartePlat plat={plat} devise={devise} quantite={panier.quantites[plat.id] ?? 0} onAjuster={(d) => ajuster(plat.id, d)} />
                </li>
              ))}
            </ul>
          )}
        </main>
      ) : (
        /* Menu par catégories */
        <main className="space-y-8 px-3 pt-5 sm:space-y-9 sm:px-4">
          {categories.length === 0 && (
            <p className="carte p-8 text-center text-encre-doux">Le menu arrive bientôt. Demandez au serveur.</p>
          )}
          {categories.map((categorie) => (
            <section key={categorie.id} id={`cat-${categorie.id}`} className="scroll-mt-20">
              <h2 className="mb-3 font-display text-2xl font-semibold text-foret-fonce">{categorie.nom}</h2>
              <ul className="grid gap-3 md:grid-cols-2">
                {categorie.plats.map((plat) => (
                  <li key={plat.id}>
                    <CartePlat plat={plat} devise={devise} quantite={panier.quantites[plat.id] ?? 0} onAjuster={(d) => ajuster(plat.id, d)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </main>
      )}

      <PiedDePage whatsappLien={whatsappLien} />

      {/* Barre panier toujours visible */}
      {nbArticles > 0 && etape === "menu" && (
        <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-3 sm:px-4 sm:pb-4">
          <button
            type="button"
            onClick={() => setEtape("recap")}
            className="btn btn-primaire btn-grand mx-auto flex w-full max-w-3xl items-center justify-between gap-2 shadow-[var(--shadow-eleve)]"
          >
            <span className="flex items-center gap-2">
              <span className="relative shrink-0">
                <ShoppingBasket size={21} aria-hidden />
                <span className="absolute -top-2 -right-2 grid h-5 min-w-5 place-items-center rounded-full bg-terracotta px-1 text-xs">{nbArticles}</span>
              </span>
              <span className="ml-1.5">Voir mon panier</span>
            </span>
            <span className="shrink-0">{formatFCFA(total, devise)}</span>
          </button>
        </div>
      )}

      {/* Récapitulatif, validation et paiement */}
      {etape === "recap" && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-beige-clair" role="dialog" aria-modal="true" aria-labelledby="titre-recap">
          <div className="mx-auto max-w-2xl px-4 pt-4 pb-10">
            <button type="button" onClick={() => setEtape("menu")} className="btn btn-doux btn-petit">
              <ChevronLeft size={16} aria-hidden /> Retour au menu
            </button>
            <h2 id="titre-recap" className="mt-4 font-display text-2xl font-semibold text-foret-fonce sm:text-3xl">
              Votre commande
            </h2>
            <p className="mt-1 inline-flex items-center gap-2 rounded-full bg-foret px-4 py-1.5 font-semibold text-white">
              {distance ? <ShoppingBag size={16} aria-hidden /> : <MapPin size={16} aria-hidden />}
              {distance ? "À emporter" : `Table ${tableNumero}`}
            </p>

            <ul className="carte mt-4 divide-y divide-beige">
              {lignes.map((l) => (
                <li key={l.plat.id} className="flex flex-wrap items-center gap-3 p-3">
                  <Vignette plat={l.plat} />
                  <div className="min-w-[140px] flex-1">
                    <p className="leading-snug font-semibold">{l.plat.nom}</p>
                    <p className="text-sm text-encre-doux">
                      {formatFCFA(l.plat.prix, devise)} × {l.quantite}
                    </p>
                    <p className="font-semibold text-terracotta">{formatFCFA(l.plat.prix * l.quantite, devise)}</p>
                  </div>
                  <div className="ml-auto">
                    <Compteur quantite={l.quantite} nom={l.plat.nom} onAjuster={(d) => ajuster(l.plat.id, d)} />
                  </div>
                </li>
              ))}
              {lignes.length === 0 && <li className="p-6 text-center text-encre-doux">Votre panier est vide.</li>}
            </ul>

            <label className="mt-5 block">
              <span className="etiquette text-base">{distance ? "Votre nom pour le retrait" : "Votre prénom ou un repère (facultatif)"}</span>
              <input
                className="champ"
                placeholder="Ex : Koffi, chemise bleue…"
                value={panier.nom ?? ""}
                onChange={(e) => setPanier((prec) => ({ ...prec, nom: e.target.value.slice(0, 30) }))}
                maxLength={30}
                autoComplete="given-name"
              />
              <span className="mt-1 block text-xs text-encre-doux">
                {distance
                  ? "Il sera affiché sur votre commande : le serveur vous appellera par ce nom au comptoir."
                  : "Si d'autres personnes commandent à votre table, cela permet au serveur de ne pas mélanger vos plats."}
              </span>
            </label>

            <label className="mt-5 block">
              <span className="etiquette text-base">Une remarque pour la cuisine ? (facultatif)</span>
              <textarea
                className="champ min-h-20 py-3"
                placeholder="Ex : sans piment, bien cuit…"
                value={panier.note}
                onChange={(e) => setPanier((prec) => ({ ...prec, note: e.target.value.slice(0, 300) }))}
                maxLength={300}
                rows={2}
              />
            </label>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-foret px-4 py-4 text-white sm:px-5">
              <span className="text-base font-semibold sm:text-lg">Total à payer</span>
              <span className="text-2xl font-semibold sm:text-3xl">{formatFCFA(total, devise)}</span>
            </div>

            <h3 className="mt-7 font-display text-xl font-semibold text-foret-fonce">Confirmer et payer</h3>
            <p className="text-sm text-encre-doux">Votre commande part en cuisine dès que vous choisissez comment payer.</p>
            <div className="mt-3 grid gap-3">
              {paiementEnLigne && (
                <button type="button" disabled={lignes.length === 0} onClick={() => envoyer("mobile_money")} className="btn btn-accent btn-grand !justify-start gap-4 py-3 text-left">
                  <Smartphone size={26} aria-hidden className="shrink-0" />
                  <span className="whitespace-normal">
                    {distance ? "Payer en ligne" : "Payer maintenant"}
                    <small className="block text-sm font-normal opacity-90">
                      {distance ? "Mobile Money uniquement · la cuisine démarre dès le paiement confirmé" : "Mobile Money · la cuisine démarre dès le paiement confirmé"}
                    </small>
                  </span>
                </button>
              )}
              {paiementEspeces && (
                <button type="button" disabled={lignes.length === 0} onClick={() => envoyer("cash")} className="btn btn-primaire btn-grand !justify-start gap-4 py-3 text-left">
                  <Banknote size={26} aria-hidden className="shrink-0" />
                  <span className="whitespace-normal">
                    Payer en espèces
                    <small className="block text-sm font-normal opacity-90">Le serveur encaisse à votre table, puis la cuisine démarre</small>
                  </span>
                </button>
              )}
              {!paiementEspeces && !paiementEnLigne && (
                <p className="rounded-xl bg-ambre-clair p-4 text-center font-semibold text-ambre">Les commandes sont momentanément indisponibles. Appelez le serveur.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Envoi en cours / erreur */}
      {envoi.etat !== "repos" && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-encre/70 px-6" role="alertdialog" aria-live="assertive">
          <div className="carte anim-entree w-full max-w-sm p-6 text-center">
            {envoi.etat === "en_cours" ? (
              <>
                <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-beige border-t-foret" />
                <p className="mt-4 text-lg font-semibold">Envoi de votre commande…</p>
                <p className="mt-1 text-sm text-encre-doux">Ne quittez pas la page.</p>
              </>
            ) : (
              <>
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ambre-clair text-ambre">
                  <WifiOff size={26} aria-hidden />
                </span>
                <p className="mt-3 text-lg font-semibold">Oups !</p>
                <p className="mt-1 text-encre-doux">{envoi.message}</p>
                <div className="mt-5 grid gap-2">
                  {envoi.actualiser ? (
                    <button
                      type="button"
                      className="btn btn-primaire"
                      onClick={() => {
                        setEnvoi({ etat: "repos" });
                        router.refresh();
                      }}
                    >
                      Actualiser le menu
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primaire" onClick={() => envoyer(envoi.mode)}>
                      Réessayer
                    </button>
                  )}
                  <button type="button" className="btn btn-doux" onClick={() => setEnvoi({ etat: "repos" })}>
                    Modifier ma commande
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Sous-composants ------------------------------ */

function Vignette({ plat }: { plat: PlatClient }) {
  return plat.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={plat.image} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-lg object-cover" loading="lazy" />
  ) : (
    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-beige text-2xl" aria-hidden>
      {plat.emoji ?? "🍽️"}
    </span>
  );
}

function CartePlat({ plat, devise, quantite, onAjuster }: { plat: PlatClient; devise: string; quantite: number; onAjuster: (delta: number) => void }) {
  const epuise = !plat.disponible;
  return (
    <article className={`carte flex min-h-32 overflow-hidden transition ${epuise ? "opacity-75" : ""} ${quantite > 0 ? "ring-2 ring-foret" : ""}`}>
      <div className="relative w-24 shrink-0 bg-beige sm:w-32">
        {plat.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={plat.image} alt={plat.nom} width={128} height={128} className="absolute inset-0 h-full w-full object-cover" loading="lazy" decoding="async" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-4xl sm:text-5xl" aria-hidden>
            {plat.emoji ?? "🍽️"}
          </span>
        )}
        {epuise && <span className="absolute inset-0 grid place-items-center bg-encre/55 text-xs font-semibold text-white sm:text-sm">Épuisé</span>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-3">
        <h3 className="leading-snug font-semibold break-words">{plat.nom}</h3>
        {plat.description && <p className="mt-1 line-clamp-2 text-xs text-encre-doux sm:text-sm">{plat.description}</p>}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-terracotta sm:text-base">{formatFCFA(plat.prix, devise)}</p>
            <p className={`flex items-center gap-1.5 text-xs font-semibold ${epuise ? "text-encre-doux" : "text-foret"}`}>
              <span className={`h-2 w-2 shrink-0 rounded-full ${epuise ? "bg-encre-doux/50" : "bg-[#2c8a57]"}`} aria-hidden />
              {epuise ? "Indisponible" : "Disponible"}
            </p>
          </div>
          {epuise ? null : quantite === 0 ? (
            <button type="button" onClick={() => onAjuster(1)} className="btn btn-primaire btn-petit ml-auto whitespace-nowrap" aria-label={`Ajouter ${plat.nom}`}>
              <Plus size={16} aria-hidden /> Ajouter
            </button>
          ) : (
            <div className="ml-auto">
              <Compteur quantite={quantite} nom={plat.nom} onAjuster={onAjuster} />
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function Compteur({ quantite, nom, onAjuster }: { quantite: number; nom: string; onAjuster: (delta: number) => void }) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" onClick={() => onAjuster(-1)} className="btn btn-doux btn-rond !h-10 !w-10 !min-h-10 sm:!h-11 sm:!w-11 sm:!min-h-11" aria-label={`Retirer un ${nom}`}>
        <Minus size={17} aria-hidden />
      </button>
      <span className="w-7 text-center text-lg font-semibold sm:w-8 sm:text-xl" aria-live="polite" aria-label={`${pluriel(quantite, "exemplaire")} de ${nom}`}>
        {quantite}
      </span>
      <button type="button" onClick={() => onAjuster(1)} className="btn btn-primaire btn-rond !h-10 !w-10 !min-h-10 sm:!h-11 sm:!w-11 sm:!min-h-11" aria-label={`Ajouter un ${nom}`}>
        <Plus size={17} aria-hidden />
      </button>
    </div>
  );
}
