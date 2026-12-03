-- Rôle « serveur » (service en salle) — migration idempotente :
-- la valeur d'énumération n'est ajoutée que si elle n'existe pas déjà,
-- ce qui permet d'appliquer la migration sur une base neuve ou existante.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'role_utilisateur' AND e.enumlabel = 'serveur'
  ) THEN
    ALTER TYPE "role_utilisateur" ADD VALUE 'serveur';
  END IF;
END
$$;
