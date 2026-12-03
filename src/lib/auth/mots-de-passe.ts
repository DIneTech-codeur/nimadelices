import bcrypt from "bcryptjs";

const TOURS = 10;

/** Hache un mot de passe ou un code d'accès (bcrypt). */
export function hacher(secret: string): Promise<string> {
  return bcrypt.hash(secret, TOURS);
}

export function verifierSecret(secret: string, hash: string): Promise<boolean> {
  return bcrypt.compare(secret, hash);
}
