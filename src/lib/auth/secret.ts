/**
 * Secret de signature des sessions (JWT HS256) et options des cookies.
 *
 * Règles de sécurité :
 *  - en PRODUCTION, `SESSION_SECRET` est OBLIGATOIRE et doit faire au moins
 *    32 caractères (≈ 32 octets d'entropie). S'il est absent ou trop court,
 *    AUCUNE session ne peut être créée ni lue : l'application refuse de
 *    s'authentifier plutôt que d'utiliser une clé prévisible ;
 *  - aucune clé de secours dérivée de `DATABASE_URL` n'est utilisée ;
 *  - en DÉVELOPPEMENT uniquement, une clé aléatoire éphémère est générée par
 *    processus (jamais versionnée, jamais prévisible).
 */
import { randomBytes } from "crypto";

export const LONGUEUR_MIN_SECRET = 32;

export class ErreurConfigurationSecurite extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ErreurConfigurationSecurite";
  }
}

type Environnement = { SESSION_SECRET?: string; NODE_ENV?: string; SESSION_SECRET_FALLBACK?: string };

/**
 * Clé de secours stockée en base, générée aléatoirement (48 octets) au premier usage.
 * Utilisée UNIQUEMENT si `SESSION_SECRET_FALLBACK=db` : environnement de démonstration
 * ou de préproduction où le fichier d'environnement peut être réinitialisé.
 * Elle n'est ni connue, ni prévisible, ni dérivée d'une autre valeur.
 */
const globalFallback = globalThis as typeof globalThis & { __dinetechSecretBase?: Uint8Array };

export function secretDeSecoursAutorise(env: Environnement = process.env): boolean {
  return (env.SESSION_SECRET_FALLBACK ?? "").trim().toLowerCase() === "db";
}

/** Injecte la clé lue en base (une seule fois par processus). */
export function definirSecretDeSecours(valeur: string): void {
  if (valeur.length < LONGUEUR_MIN_SECRET) throw new ErreurConfigurationSecurite("Clé de secours trop courte.");
  globalFallback.__dinetechSecretBase = new TextEncoder().encode(valeur);
}

/** Clé de secours déjà chargée en mémoire, ou null. */
export function secretDeSecoursEnMemoire(): Uint8Array | null {
  return globalFallback.__dinetechSecretBase ?? null;
}

/** Clé aléatoire de développement, stable pendant la vie du processus (rechargements à chaud). */
function secretDeveloppement(): Uint8Array {
  const global = globalThis as typeof globalThis & { __dinetechSecretDeveloppement?: Uint8Array };
  if (!global.__dinetechSecretDeveloppement) {
    global.__dinetechSecretDeveloppement = new Uint8Array(randomBytes(48));
  }
  return global.__dinetechSecretDeveloppement;
}

/** Renvoie la clé de signature, ou lève une erreur de configuration en production. */
export function secretSession(env: Environnement = process.env): Uint8Array {
  const valeur = env.SESSION_SECRET?.trim();
  if (valeur && valeur.length >= LONGUEUR_MIN_SECRET) {
    return new TextEncoder().encode(valeur);
  }

  const secours = globalFallback.__dinetechSecretBase;
  if (secours && secretDeSecoursAutorise(env)) {
    console.warn("[sécurité] SESSION_SECRET absent : clé de secours aléatoire stockée en base utilisée (démo/préproduction).");
    return secours;
  }

  if (env.NODE_ENV === "production") {
    throw new ErreurConfigurationSecurite(
      `SESSION_SECRET manquant ou trop court (${LONGUEUR_MIN_SECRET} caractères minimum). ` +
        "Générez-le avec `openssl rand -base64 48` puis déclarez-le dans les variables d'environnement. " +
        "Aucune session ne sera créée tant que ce secret n'est pas configuré.",
    );
  }

  console.warn(
    "[sécurité] SESSION_SECRET absent : clé aléatoire éphémère utilisée (développement local uniquement).",
  );
  return secretDeveloppement();
}

/** Hôte local (tests, développement) : les cookies Secure n'y sont pas exigés. */
export function estHoteLocal(host: string | null | undefined): boolean {
  const brut = (host ?? "").toLowerCase();
  // IPv6 entre crochets : « [::1]:3000 » → « ::1 »
  const nom = brut.startsWith("[") ? brut.slice(1, brut.indexOf("]") === -1 ? undefined : brut.indexOf("]")) : brut.split(":")[0]!;
  return nom === "localhost" || nom === "127.0.0.1" || nom === "0.0.0.0" || nom === "::1";
}

/**
 * La connexion est-elle en HTTPS ?
 * `x-forwarded-proto` fait foi (Vercel, tunnels). S'il est absent en production
 * et que l'hôte n'est pas local, on applique le mode sécurisé par défaut.
 */
export function protocoleHttps(
  proto: string | null | undefined,
  host: string | null | undefined,
  nodeEnv: string | undefined,
): boolean {
  if (proto === "https") return true;
  if (proto === "http") return false;
  return nodeEnv === "production" && !estHoteLocal(host);
}

/** Options du cookie de session : httpOnly, SameSite=Lax, Secure si HTTPS. */
export function optionsCookieSession(https: boolean, maxAgeSecondes: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: https,
    path: "/",
    maxAge: maxAgeSecondes,
  };
}
