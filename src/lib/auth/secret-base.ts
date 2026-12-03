/**
 * Clé de session de secours stockée en base (démonstration / préproduction).
 *
 * Pourquoi : dans certains environnements d'aperçu, le fichier `.env` est réinitialisé
 * au redémarrage ; sans clé, l'application refuse (à raison) toute connexion. Si et
 * seulement si `SESSION_SECRET_FALLBACK=db`, on génère ici une clé ALÉATOIRE de 48 octets
 * et on la conserve en base, donc stable entre deux redémarrages.
 *
 * En production réelle : laisser `SESSION_SECRET_FALLBACK` vide et définir `SESSION_SECRET`.
 */
import { randomBytes } from "crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { definirSecretDeSecours, secretDeSecoursAutorise, secretDeSecoursEnMemoire } from "./secret";

let chargement: Promise<void> | null = null;

async function charger(): Promise<void> {
  if (secretDeSecoursEnMemoire() || !secretDeSecoursAutorise()) return;
  await db.execute(sql`
    create table if not exists secret_serveur (
      id integer primary key default 1,
      valeur text not null,
      cree_le timestamptz not null default now(),
      constraint secret_serveur_ligne_unique unique (id)
    )
  `);
  await db.execute(sql`
    insert into secret_serveur (id, valeur) values (1, ${randomBytes(48).toString("base64")})
    on conflict (id) do nothing
  `);
  const resultat = await db.execute<{ valeur: string }>(sql`select valeur from secret_serveur where id = 1`);
  const valeur = (resultat.rows[0] as { valeur?: string } | undefined)?.valeur;
  if (valeur) definirSecretDeSecours(valeur);
}

/** À appeler au début des actions de connexion (sans effet si SESSION_SECRET est défini). */
export async function assurerSecretDeSecours(): Promise<void> {
  if (!secretDeSecoursAutorise() || secretDeSecoursEnMemoire()) return;
  chargement ??= charger().catch((erreur) => {
    chargement = null;
    console.error("[sécurité] chargement de la clé de secours impossible :", erreur instanceof Error ? erreur.message : erreur);
  });
  await chargement;
}
