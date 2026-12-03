/**
 * Statuts de commande et de paiement : libellés, transitions autorisées.
 * Logique pure (sans base de données) → testée unitairement.
 */

export const STATUTS_COMMANDE = ["nouvelle", "en_preparation", "prete", "servie", "annulee"] as const;
export type StatutCommande = (typeof STATUTS_COMMANDE)[number];

export const MODES_PAIEMENT = ["cash", "mobile_money"] as const;
export type ModePaiement = (typeof MODES_PAIEMENT)[number];

export const STATUTS_PAIEMENT = [
  "cash_a_payer",
  "cash_paye",
  "mm_en_attente",
  "mm_paye",
  "echoue",
] as const;
export type StatutPaiement = (typeof STATUTS_PAIEMENT)[number];

export const LIBELLES_STATUT: Record<StatutCommande, string> = {
  nouvelle: "Nouvelle commande",
  en_preparation: "En préparation",
  prete: "Prête",
  servie: "Servie",
  annulee: "Annulée",
};

export const LIBELLES_PAIEMENT: Record<StatutPaiement, string> = {
  cash_a_payer: "Cash à encaisser",
  cash_paye: "Payé en cash",
  mm_en_attente: "Mobile Money en attente",
  mm_paye: "Payé Mobile Money",
  echoue: "Paiement échoué",
};

export const LIBELLES_MODE: Record<ModePaiement, string> = {
  cash: "Cash",
  mobile_money: "Mobile Money",
};

/** Transitions autorisées depuis chaque statut. */
const TRANSITIONS: Record<StatutCommande, readonly StatutCommande[]> = {
  nouvelle: ["en_preparation", "prete", "annulee"],
  en_preparation: ["prete", "annulee"],
  prete: ["servie", "annulee"],
  servie: [],
  annulee: [],
};

export function transitionAutorisee(de: StatutCommande, vers: StatutCommande): boolean {
  return TRANSITIONS[de].includes(vers);
}

export function estTerminee(statut: StatutCommande): boolean {
  return statut === "servie" || statut === "annulee";
}

export function estPayee(statutPaiement: StatutPaiement): boolean {
  return statutPaiement === "cash_paye" || statutPaiement === "mm_paye";
}

export function statutPaiementInitial(mode: ModePaiement): StatutPaiement {
  return mode === "cash" ? "cash_a_payer" : "mm_en_attente";
}

/** Un cash peut être encaissé uniquement s'il n'est pas encore payé (par le SERVEUR, jamais par la cuisine). */
export function peutEncaisserCash(commande: {
  modePaiement: ModePaiement;
  statutPaiement: StatutPaiement;
  statut: StatutCommande;
}): boolean {
  return (
    commande.modePaiement === "cash" &&
    commande.statutPaiement === "cash_a_payer" &&
    commande.statut !== "annulee"
  );
}

/** Étapes affichées au client (l'annulation est traitée à part). */
export const ETAPES_CLIENT: { statut: StatutCommande; titre: string; emoji: string; detail: string }[] = [
  { statut: "nouvelle", titre: "Commande reçue", emoji: "📩", detail: "La cuisine a bien reçu votre commande." },
  { statut: "en_preparation", titre: "En préparation", emoji: "👨🏾‍🍳", detail: "Votre commande est en cours de préparation." },
  { statut: "prete", titre: "Prête", emoji: "🔔", detail: "Le serveur arrive à votre table." },
  { statut: "servie", titre: "Servie", emoji: "🍽️", detail: "Bon appétit !" },
];

export function indexEtape(statut: StatutCommande): number {
  return ETAPES_CLIENT.findIndex((e) => e.statut === statut);
}

/* -------------------------------------------------------------------------- */
/*  Règle « payer d'abord » : pas de préparation avant paiement confirmé       */
/* -------------------------------------------------------------------------- */

/** Pourquoi une commande « nouvelle » est verrouillée en cuisine (null = déverrouillée). */
export type AttentePaiement = "cash" | "mobile_money" | "echoue";

export function attentePaiement(commande: {
  statut: StatutCommande;
  modePaiement: ModePaiement;
  statutPaiement: StatutPaiement;
}): AttentePaiement | null {
  if (commande.statut !== "nouvelle") return null;
  if (estPayee(commande.statutPaiement)) return null;
  if (commande.statutPaiement === "echoue") return "echoue";
  return commande.modePaiement === "cash" ? "cash" : "mobile_money";
}

/** La cuisine peut-elle se mettre au travail ? Oui : commande nouvelle ET déjà payée. */
export function peutDemarrerPreparation(commande: { statut: StatutCommande; statutPaiement: StatutPaiement }): boolean {
  return commande.statut === "nouvelle" && estPayee(commande.statutPaiement);
}

const MESSAGES_ATTENTE: Record<AttentePaiement, string> = {
  cash: "Paiement en espèces non encaissé : le serveur doit d'abord encaisser, puis la cuisine peut commencer.",
  mobile_money: "Le paiement Mobile Money n'est pas encore confirmé : la cuisine commence dès qu'il l'est.",
  echoue: "Le paiement Mobile Money a échoué : la cuisine attend un nouveau paiement ou un règlement en espèces.",
};

/** Message d'erreur si on tente de lancer la préparation d'une commande non payée, sinon null. */
export function erreurAvantPreparation(
  commande: { statut: StatutCommande; modePaiement: ModePaiement; statutPaiement: StatutPaiement },
  vers: StatutCommande,
): string | null {
  if (vers !== "en_preparation" && vers !== "prete") return null;
  const attente = attentePaiement(commande);
  return attente ? MESSAGES_ATTENTE[attente] : null;
}

/** Étapes d'une commande À DISTANCE : vocabulaire de retrait, pas de service à table. */
export const ETAPES_CLIENT_DISTANCE: { statut: StatutCommande; titre: string; emoji: string; detail: string }[] = [
  { statut: "nouvelle", titre: "Commande reçue", emoji: "📩", detail: "Votre commande est payée. La cuisine va la préparer." },
  { statut: "en_preparation", titre: "En préparation", emoji: "👨🏾‍🍳", detail: "Votre commande est en cours de préparation." },
  { statut: "prete", titre: "Prête, venez chercher", emoji: "🛍️", detail: "Votre commande est prête ! Présentez-vous au comptoir pour la retirer." },
  { statut: "servie", titre: "Remise au comptoir", emoji: "🤝", detail: "Le serveur vous a remis votre commande. Bon appétit !" },
];

/** Vocabulaire selon le canal (sur place / à distance). */
export function etapesClient(aEmporter: boolean): typeof ETAPES_CLIENT {
  return aEmporter ? ETAPES_CLIENT_DISTANCE : ETAPES_CLIENT;
}

/** Le plat est-il prêt à être retiré / apporté ? (déclenche la mélodie de fin côté client). */
export function commandeTermineePourClient(statut: StatutCommande): boolean {
  return statut === "prete" || statut === "servie";
}
