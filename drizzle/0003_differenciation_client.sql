-- Différenciation des clients d'une même table + clôture du suivi côté client.
--  - repere      : A, B, C… (un repère par commande, par table)
--  - nom_client  : prénom ou repère libre saisi par le client (facultatif)
--  - recue_le    : le client a confirmé la réception → son suivi est clos
-- Migration idempotente (IF NOT EXISTS) : applicable sur une base neuve ou existante.
ALTER TABLE "commandes" ADD COLUMN IF NOT EXISTS "repere" text;--> statement-breakpoint
ALTER TABLE "commandes" ADD COLUMN IF NOT EXISTS "nom_client" text;--> statement-breakpoint
ALTER TABLE "commandes" ADD COLUMN IF NOT EXISTS "recue_le" timestamp with time zone;
