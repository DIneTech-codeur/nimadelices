-- Commande à distance (à emporter) : le client scanne le QR « commande à distance » du restaurant,
-- commande et paye en ligne (Mobile Money uniquement), sans table. Migration idempotente.
ALTER TABLE "commandes" ADD COLUMN IF NOT EXISTS "a_emporter" boolean DEFAULT false NOT NULL;