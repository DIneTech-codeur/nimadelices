CREATE TYPE "public"."mode_paiement" AS ENUM('cash', 'mobile_money');--> statement-breakpoint
CREATE TYPE "public"."role_utilisateur" AS ENUM('patron', 'cuisine');--> statement-breakpoint
CREATE TYPE "public"."statut_commande" AS ENUM('nouvelle', 'en_preparation', 'prete', 'servie', 'annulee');--> statement-breakpoint
CREATE TYPE "public"."statut_paiement" AS ENUM('cash_a_payer', 'cash_paye', 'mm_en_attente', 'mm_paye', 'echoue');--> statement-breakpoint
CREATE TABLE "categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"restaurant_id" integer NOT NULL,
	"nom" text NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "commandes" (
	"id" serial PRIMARY KEY NOT NULL,
	"restaurant_id" integer NOT NULL,
	"table_id" integer,
	"table_numero" integer NOT NULL,
	"numero" text NOT NULL,
	"statut" "statut_commande" DEFAULT 'nouvelle' NOT NULL,
	"mode_paiement" "mode_paiement" NOT NULL,
	"statut_paiement" "statut_paiement" NOT NULL,
	"total" integer NOT NULL,
	"note" text,
	"client_token" text NOT NULL,
	"reference_paiement" text,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"mis_a_jour_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lignes_commande" (
	"id" serial PRIMARY KEY NOT NULL,
	"commande_id" integer NOT NULL,
	"plat_id" integer,
	"nom" text NOT NULL,
	"prix" integer NOT NULL,
	"quantite" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "paiements" (
	"id" serial PRIMARY KEY NOT NULL,
	"commande_id" integer NOT NULL,
	"fournisseur" text NOT NULL,
	"reference" text NOT NULL,
	"montant" integer NOT NULL,
	"statut" text DEFAULT 'en_attente' NOT NULL,
	"url_paiement" text,
	"donnees" jsonb,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"mis_a_jour_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "paiements_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
CREATE TABLE "plats" (
	"id" serial PRIMARY KEY NOT NULL,
	"restaurant_id" integer NOT NULL,
	"category_id" integer NOT NULL,
	"nom" text NOT NULL,
	"description" text,
	"prix" integer NOT NULL,
	"emoji" text,
	"image" text,
	"disponible" boolean DEFAULT true NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "restaurants" (
	"id" serial PRIMARY KEY NOT NULL,
	"nom" text NOT NULL,
	"slug" text NOT NULL,
	"logo" text,
	"devise" text DEFAULT 'FCFA' NOT NULL,
	"numero_mobile_money" text,
	"actif" boolean DEFAULT true NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "restaurants_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "tables" (
	"id" serial PRIMARY KEY NOT NULL,
	"restaurant_id" integer NOT NULL,
	"numero" integer NOT NULL,
	"libelle" text
);
--> statement-breakpoint
CREATE TABLE "utilisateurs" (
	"id" serial PRIMARY KEY NOT NULL,
	"restaurant_id" integer NOT NULL,
	"role" "role_utilisateur" NOT NULL,
	"identifiant" text NOT NULL,
	"code_hash" text NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_table_id_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."tables"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lignes_commande" ADD CONSTRAINT "lignes_commande_commande_id_commandes_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lignes_commande" ADD CONSTRAINT "lignes_commande_plat_id_plats_id_fk" FOREIGN KEY ("plat_id") REFERENCES "public"."plats"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_commande_id_commandes_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plats" ADD CONSTRAINT "plats_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plats" ADD CONSTRAINT "plats_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tables" ADD CONSTRAINT "tables_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "utilisateurs" ADD CONSTRAINT "utilisateurs_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "categories_restaurant_idx" ON "categories" USING btree ("restaurant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "commandes_client_token_idx" ON "commandes" USING btree ("client_token");--> statement-breakpoint
CREATE INDEX "commandes_restaurant_cree_idx" ON "commandes" USING btree ("restaurant_id","cree_le");--> statement-breakpoint
CREATE INDEX "lignes_commande_commande_idx" ON "lignes_commande" USING btree ("commande_id");--> statement-breakpoint
CREATE INDEX "paiements_commande_idx" ON "paiements" USING btree ("commande_id");--> statement-breakpoint
CREATE INDEX "plats_restaurant_idx" ON "plats" USING btree ("restaurant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tables_restaurant_numero_idx" ON "tables" USING btree ("restaurant_id","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "utilisateurs_restaurant_identifiant_idx" ON "utilisateurs" USING btree ("restaurant_id","identifiant");