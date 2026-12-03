/**
 * Sessions signées (JWT HS256 via `jose`) stockées dans des cookies httpOnly.
 * Un cookie distinct par rôle (patron / cuisine / serveur) : les trois espaces
 * peuvent rester ouverts côte à côte sur la même tablette pendant un service.
 *
 * Sécurité :
 *  - la clé de signature vient exclusivement de `SESSION_SECRET` (voir ./secret.ts) ;
 *  - aucune clé de secours prévisible en production ;
 *  - cookie httpOnly, SameSite=Lax, Secure dès que la connexion est en HTTPS ;
 *  - expiration à 14 h (une journée de service) ; la déconnexion supprime le cookie.
 */
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import type { Role, SessionData } from "./autorisation";
import { optionsCookieSession, protocoleHttps, secretSession } from "./secret";

const NOMS_COOKIE: Record<Role, string> = { patron: "qr_patron", cuisine: "qr_cuisine", serveur: "qr_serveur" };
export const DUREE_SESSION_SECONDES = 60 * 60 * 14; // 14 h

/** Options du cookie pour le rôle donné (Secure calculé à partir de la requête). */
async function optionsCookie(role: Role) {
  const h = await headers();
  const https = protocoleHttps(h.get("x-forwarded-proto"), h.get("host"), process.env.NODE_ENV);
  return { nom: NOMS_COOKIE[role], options: optionsCookieSession(https, DUREE_SESSION_SECONDES) };
}

export async function ouvrirSession(data: SessionData): Promise<void> {
  const token = await new SignJWT({ uid: data.uid, rid: data.rid, role: data.role, slug: data.slug })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DUREE_SESSION_SECONDES}s`)
    .sign(secretSession());

  const { nom, options } = await optionsCookie(data.role);
  (await cookies()).set(nom, token, options);
}

export async function lireSession(role: Role): Promise<SessionData | null> {
  const brut = (await cookies()).get(NOMS_COOKIE[role])?.value;
  if (!brut) return null;
  try {
    const { payload } = await jwtVerify(brut, secretSession());
    if (payload.role !== role) return null;
    const uid = Number(payload.uid);
    const rid = Number(payload.rid);
    if (!Number.isInteger(uid) || !Number.isInteger(rid) || !payload.exp) return null;
    return { uid, rid, role, slug: String(payload.slug ?? "") };
  } catch {
    // Signature invalide, secret absent en production ou jeton expiré.
    return null;
  }
}

/** Déconnexion : supprime le cookie du rôle (chemin et attributs identiques). */
export async function fermerSession(role: Role): Promise<void> {
  const jar = await cookies();
  const { nom } = await optionsCookie(role);
  jar.delete({ name: nom, path: "/" });
}
