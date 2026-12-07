/**
 * Schéma de la base de données (PostgreSQL via Drizzle ORM).
 *
 * Toutes les tables « métier » portent un `restaurant_id` : c'est la clé de
 * l'isolation multi-restaurant. Chaque requête côté serveur filtre dessus.
 *
 * Choix notables (justifiés dans le README) :
 *  - les prix et totaux sont des entiers (FCFA, pas de décimales) ;
 *  - `commandes.table_numero` fige le numéro de table au moment de la commande
 *    pour que l'historique reste lisible même si la table est supprimée ;
 *  - `commandes.client_token` (unique) sert d'idempotence anti-doublon et de
 *    jeton d'accès à la page de suivi côté client ;
 *  - une table `paiements` trace chaque transaction Mobile Money (référence du
 *    fournisseur, réponse du webhook) : indispensable pour brancher FedaPay / KKiaPay.
 */
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ----------------------------- Énumérations ----------------------------- */

export const statutCommandeEnum = pgEnum("statut_commande", [
  "nouvelle",
  "en_preparation",
  "prete",
  "servie",
  "annulee",
]);

export const modePaiementEnum = pgEnum("mode_paiement", ["cash", "mobile_money"]);

export const statutPaiementEnum = pgEnum("statut_paiement", [
  "cash_a_payer",
  "cash_paye",
  "mm_en_attente",
  "mm_paye",
  "echoue",
]);

export const roleUtilisateurEnum = pgEnum("role_utilisateur", ["patron", "cuisine", "serveur"]);

/* ------------------------------- Tables -------------------------------- */

export const restaurants = pgTable("restaurants", {
  id: serial("id").primaryKey(),
  nom: text("nom").notNull(),
  slug: text("slug").notNull().unique(),
  logo: text("logo"),
  devise: text("devise").notNull().default("FCFA"),
  numeroMobileMoney: text("numero_mobile_money"),
  actif: boolean("actif").notNull().default(true),
  /** Restaurant de démonstration : seul celui-ci peut être réinitialisé par le bouton « Réinitialiser la démo ». */
  estDemo: boolean("est_demo").notNull().default(false),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Réglages propres à chaque restaurant (1 ligne par restaurant) :
 * présentation affichée aux clients, moyens de paiement acceptés,
 * numéro WhatsApp DineTech et état du mode démonstration.
 */
export const reglagesRestaurant = pgTable("restaurant_settings", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id")
    .notNull()
    .unique()
    .references(() => restaurants.id, { onDelete: "cascade" }),
  slogan: text("slogan"),
  description: text("description"),
  adresse: text("adresse"),
  telephone: text("telephone"),
  /** Numéro WhatsApp de l'équipe DineTech (jamais inventé : vide tant qu'il n'est pas configuré). */
  whatsappDinetech: text("whatsapp_dinetech"),
  accepteCash: boolean("accepte_cash").notNull().default(true),
  accepteMobileMoney: boolean("accepte_mobile_money").notNull().default(true),
  /** Mode démonstration actif : le simulateur génère des commandes identifiées « démo ». */
  demoActive: boolean("demo_active").notNull().default(false),
  demoDemarreLe: timestamp("demo_demarre_le", { withTimezone: true }),
  misAJourLe: timestamp("mis_a_jour_le", { withTimezone: true }).notNull().defaultNow(),
});

export const tables = pgTable(
  "tables",
  {
    id: serial("id").primaryKey(),
    restaurantId: integer("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    numero: integer("numero").notNull(),
    libelle: text("libelle"),
  },
  (t) => [uniqueIndex("tables_restaurant_numero_idx").on(t.restaurantId, t.numero)],
);

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    restaurantId: integer("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    nom: text("nom").notNull(),
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [index("categories_restaurant_idx").on(t.restaurantId)],
);

export const plats = pgTable(
  "plats",
  {
    id: serial("id").primaryKey(),
    restaurantId: integer("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    nom: text("nom").notNull(),
    description: text("description"),
    /** Prix en FCFA, entier. */
    prix: integer("prix").notNull(),
    emoji: text("emoji"),
    image: text("image"),
    disponible: boolean("disponible").notNull().default(true),
    ordre: integer("ordre").notNull().default(0),
  },
  (t) => [index("plats_restaurant_idx").on(t.restaurantId)],
);

export const commandes = pgTable(
  "commandes",
  {
    id: serial("id").primaryKey(),
    restaurantId: integer("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    tableId: integer("table_id").references(() => tables.id, { onDelete: "set null" }),
    /** Numéro de table figé (lisible même si la table est supprimée). */
    tableNumero: integer("table_numero").notNull(),
    /** Numéro court lisible, remis à zéro chaque jour : « 001 », « 002 »… */
    numero: text("numero").notNull(),
    statut: statutCommandeEnum("statut").notNull().default("nouvelle"),
    modePaiement: modePaiementEnum("mode_paiement").notNull(),
    statutPaiement: statutPaiementEnum("statut_paiement").notNull(),
    /** Total en FCFA, recalculé par le serveur. */
    total: integer("total").notNull(),
    note: text("note"),
    /** Jeton généré par le téléphone du client : idempotence + accès au suivi. */
    clientToken: text("client_token").notNull(),
    /** Commande générée par le simulateur de démonstration (jamais une vraie vente). */
    estSimulee: boolean("est_simulee").notNull().default(false),
    /** Commande à distance (à emporter) : sans table, payée en ligne uniquement. */
    aEmporter: boolean("a_emporter").notNull().default(false),
    /** Repère de table (A, B, C…) : distingue plusieurs clients assis à la même table. */
    repere: text("repere"),
    /** Prénom ou repère libre saisi par le client (facultatif, 30 caractères max). */
    nomClient: text("nom_client"),
    /** Le client a confirmé avoir reçu sa commande : son suivi est clôturé. */
    recueLe: timestamp("recue_le", { withTimezone: true }),
    referencePaiement: text("reference_paiement"),
    /** Suppression avec trace : la commande n'est jamais effacée, elle est marquée supprimée. */
    supprimeeLe: timestamp("supprimee_le", { withTimezone: true }),
    /** Motif saisi au moment de la suppression. */
    motifSuppression: text("motif_suppression"),
    /** Membre de l'équipe qui a supprimé la commande. */
    supprimePar: integer("supprime_par").references(() => utilisateurs.id, { onDelete: "set null" }),
    /** Cuisinier qui a pris en charge la préparation. */
    preparePar: integer("prepare_par").references(() => utilisateurs.id, { onDelete: "set null" }),
    /** Serveur qui a servi la commande. */
    serviPar: integer("servi_par").references(() => utilisateurs.id, { onDelete: "set null" }),
    creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
    misAJourLe: timestamp("mis_a_jour_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("commandes_client_token_idx").on(t.clientToken),
    index("commandes_restaurant_cree_idx").on(t.restaurantId, t.creeLe),
  ],
);

export const lignesCommande = pgTable(
  "lignes_commande",
  {
    id: serial("id").primaryKey(),
    commandeId: integer("commande_id")
      .notNull()
      .references(() => commandes.id, { onDelete: "cascade" }),
    platId: integer("plat_id").references(() => plats.id, { onDelete: "set null" }),
    /** Nom et prix figés au moment de la commande. */
    nom: text("nom").notNull(),
    prix: integer("prix").notNull(),
    quantite: integer("quantite").notNull(),
  },
  (t) => [index("lignes_commande_commande_idx").on(t.commandeId)],
);

export const utilisateurs = pgTable(
  "utilisateurs",
  {
    id: serial("id").primaryKey(),
    restaurantId: integer("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    role: roleUtilisateurEnum("role").notNull(),
    identifiant: text("identifiant").notNull(),
    /** Mot de passe (patron) ou code d'accès (cuisine, serveur), haché avec bcrypt. */
    codeHash: text("code_hash").notNull(),
    /** Compte désactivé : ne peut plus se connecter, mais reste lié à l'historique des commandes. */
    actif: boolean("actif").notNull().default(true),
    creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("utilisateurs_restaurant_identifiant_idx").on(t.restaurantId, t.identifiant)],
);

export const paiements = pgTable(
  "paiements",
  {
    id: serial("id").primaryKey(),
    commandeId: integer("commande_id")
      .notNull()
      .references(() => commandes.id, { onDelete: "cascade" }),
    /** Identifiant du fournisseur : « simule », « fedapay », « kkiapay »… */
    fournisseur: text("fournisseur").notNull(),
    /** Référence unique côté fournisseur (id de transaction). */
    reference: text("reference").notNull().unique(),
    montant: integer("montant").notNull(),
    /** en_attente | paye | echoue */
    statut: text("statut").notNull().default("en_attente"),
    urlPaiement: text("url_paiement"),
    /** Dernière charge utile reçue du webhook (audit). */
    donnees: jsonb("donnees"),
    creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
    misAJourLe: timestamp("mis_a_jour_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("paiements_commande_idx").on(t.commandeId)],
);

/* -------------------------------- Types -------------------------------- */

export type Restaurant = typeof restaurants.$inferSelect;
export type ReglagesRestaurant = typeof reglagesRestaurant.$inferSelect;
export type Table = typeof tables.$inferSelect;
export type Categorie = typeof categories.$inferSelect;
export type Plat = typeof plats.$inferSelect;
export type Commande = typeof commandes.$inferSelect;
export type LigneCommande = typeof lignesCommande.$inferSelect;
export type Utilisateur = typeof utilisateurs.$inferSelect;
export type Paiement = typeof paiements.$inferSelect;
