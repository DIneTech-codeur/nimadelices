/** Règles d'autorisation pures (testées unitairement). */

export type Role = "patron" | "cuisine" | "serveur";

export type SessionData = {
  /** id utilisateur */
  uid: number;
  /** id restaurant */
  rid: number;
  role: Role;
  slug: string;
};

/**
 * Une session n'ouvre l'accès qu'à SON restaurant.
 * Le patron a aussi accès à l'écran cuisine ; l'inverse est faux.
 */
export function sessionAutorisee(
  session: SessionData | null | undefined,
  restaurantId: number,
  roleRequis: Role,
): session is SessionData {
  if (!session) return false;
  if (session.rid !== restaurantId) return false;
  if (roleRequis === "patron") return session.role === "patron";
  if (roleRequis === "cuisine") return session.role === "patron" || session.role === "cuisine";
  if (roleRequis === "serveur") return session.role === "patron" || session.role === "serveur";
  return false;
}
