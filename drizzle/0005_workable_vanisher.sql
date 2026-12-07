ALTER TABLE "commandes" ADD COLUMN "supprimee_le" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commandes" ADD COLUMN "motif_suppression" text;--> statement-breakpoint
ALTER TABLE "commandes" ADD COLUMN "supprime_par" integer;--> statement-breakpoint
ALTER TABLE "commandes" ADD COLUMN "prepare_par" integer;--> statement-breakpoint
ALTER TABLE "commandes" ADD COLUMN "servi_par" integer;--> statement-breakpoint
ALTER TABLE "utilisateurs" ADD COLUMN "actif" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_supprime_par_utilisateurs_id_fk" FOREIGN KEY ("supprime_par") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_prepare_par_utilisateurs_id_fk" FOREIGN KEY ("prepare_par") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_servi_par_utilisateurs_id_fk" FOREIGN KEY ("servi_par") REFERENCES "public"."utilisateurs"("id") ON DELETE set null ON UPDATE no action;