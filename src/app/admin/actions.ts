"use server";

/**
 * Actions serveur de l'administration (espace patron).
 * Chaque action commence par `exigerAdmin()` : le restaurant est déduit de la
 * session signée (jamais d'un champ de formulaire) et toutes les requêtes
 * filtrent sur `restaurantId` - un patron ne peut pas toucher un autre restaurant.
 */
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { categories, plats, reglagesRestaurant, restaurants, tables, utilisateurs } from "@/db/schema";
import { exigerAdmin } from "@/lib/auth/acces";
import { authentifier } from "@/lib/auth/connexion";
import { assurerSecretDeSecours } from "@/lib/auth/secret-base";
import { hacher, verifierSecret } from "@/lib/auth/mots-de-passe";
import { fermerSession, ouvrirSession } from "@/lib/auth/session";
import { ErreurConfigurationSecurite } from "@/lib/auth/secret";
import { changerStatutCommande, encaisserCash } from "@/lib/commandes/requetes";
import { STATUTS_COMMANDE } from "@/lib/commandes/statuts";
import { ErreurHttp } from "@/lib/erreurs";
import { validerImageData } from "@/lib/images";
import { getReglages } from "@/lib/reglages";
import { normaliserNumeroWhatsApp } from "@/lib/whatsapp";

/* ------------------------------- Connexion ------------------------------- */

/** Connexion patron : action serveur pure (fonctionne sans JavaScript côté navigateur). */
export async function connexionAdmin(formData: FormData): Promise<void> {
  // Clé de session de secours (démo/préproduction) si SESSION_SECRET a disparu.
  await assurerSecretDeSecours();
  const slug = String(formData.get("restaurant") ?? "").trim().toLowerCase() || null;
  const echec: (message: string) => never = (message) =>
    redirect(`/admin/login?${slug ? `r=${encodeURIComponent(slug)}&` : ""}erreur=${encodeURIComponent(message)}`);

  const identifiant = String(formData.get("identifiant") ?? "").trim();
  const secret = String(formData.get("secret") ?? "");
  if (!identifiant || !secret) echec("Entrez votre identifiant et votre mot de passe.");

  const resultat = await authentifier({ role: "patron", slug, identifiant, secret });
  if (!resultat.ok) echec(resultat.message);

  try {
    await ouvrirSession({ uid: resultat.utilisateur.id, rid: resultat.restaurant.id, role: "patron", slug: resultat.restaurant.slug });
  } catch (erreur) {
    if (erreur instanceof ErreurConfigurationSecurite) {
      echec("Connexion indisponible : configuration de sécurité du serveur incomplète (SESSION_SECRET). Contactez l'administrateur.");
    }
    throw erreur;
  }
  redirect("/admin");
}

export async function deconnexionAdmin(): Promise<void> {
  await fermerSession("patron");
  redirect("/admin/login");
}

/* ------------------------------- Utilitaires ------------------------------ */

/** Rafraîchit l'administration puis redirige vers une page avec un message. */
function retour(page: string, message: string, erreur = false): never {
  revalidatePath("/admin", "layout");
  redirect(`/admin${page ? `/${page}` : ""}?${erreur ? "erreur" : "ok"}=${encodeURIComponent(message)}`);
}

function lireId(formData: FormData, champ = "id"): number {
  const id = Number(formData.get(champ));
  return Number.isInteger(id) && id > 0 ? id : -1;
}

/** Échange la position d'un élément avec son voisin, puis renumérote 0..n-1. */
async function deplacer<T extends { id: number }>(
  liste: T[],
  id: number,
  direction: string,
  majOrdre: (id: number, ordre: number) => Promise<unknown>,
): Promise<void> {
  const index = liste.findIndex((e) => e.id === id);
  if (index < 0) return;
  const cible = direction === "haut" ? index - 1 : index + 1;
  if (cible < 0 || cible >= liste.length) return;
  const nouvelle = [...liste];
  [nouvelle[index], nouvelle[cible]] = [nouvelle[cible]!, nouvelle[index]!];
  await Promise.all(nouvelle.map((e, i) => majOrdre(e.id, i)));
}

type ChoixImage = { action: "garder" } | { action: "definir"; valeur: string } | { action: "retirer" } | { action: "invalide" };

/** Lit le champ photo (envoyé par PhotoUpload) : nouvelle image, suppression ou aucun changement. */
function lireChoixImage(formData: FormData): ChoixImage {
  const data = String(formData.get("imageData") ?? "");
  if (data) return validerImageData(data) ? { action: "definir", valeur: data } : { action: "invalide" };
  if (formData.get("retirerImage") === "1") return { action: "retirer" };
  return { action: "garder" };
}

/* ------------------------------- Catégories ------------------------------- */

const schemaCategorie = z.object({ nom: z.string().trim().min(1).max(60) });

export async function creerCategorie(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const analyse = schemaCategorie.safeParse({ nom: formData.get("nom") });
  if (!analyse.success) retour("menu", "Nom de catégorie invalide (60 caractères maximum).", true);

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${categories.ordre}), -1)::int` })
    .from(categories)
    .where(eq(categories.restaurantId, restaurant.id));
  await db.insert(categories).values({ restaurantId: restaurant.id, nom: analyse.data.nom, ordre: (max ?? -1) + 1 });
  retour("menu", "Catégorie ajoutée.");
}

export async function renommerCategorie(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const analyse = schemaCategorie.safeParse({ nom: formData.get("nom") });
  if (!analyse.success) retour("menu", "Nom de catégorie invalide.", true);
  await db
    .update(categories)
    .set({ nom: analyse.data.nom })
    .where(and(eq(categories.id, lireId(formData)), eq(categories.restaurantId, restaurant.id)));
  retour("menu", "Catégorie renommée.");
}

export async function supprimerCategorie(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  await db.delete(categories).where(and(eq(categories.id, lireId(formData)), eq(categories.restaurantId, restaurant.id)));
  retour("menu", "Catégorie supprimée (avec ses plats).");
}

export async function deplacerCategorie(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const liste = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.restaurantId, restaurant.id))
    .orderBy(asc(categories.ordre), asc(categories.id));
  await deplacer(liste, lireId(formData), String(formData.get("direction")), (id, ordre) =>
    db.update(categories).set({ ordre }).where(and(eq(categories.id, id), eq(categories.restaurantId, restaurant.id))),
  );
  revalidatePath("/admin", "layout");
  redirect("/admin/menu");
}

/* ---------------------------------- Plats --------------------------------- */

const schemaPlat = z.object({
  nom: z.string().trim().min(1, "Nom requis").max(80),
  description: z.string().trim().max(160).optional(),
  prix: z.coerce.number().int("Prix entier").min(0).max(10_000_000),
  emoji: z.string().trim().max(8).optional(),
  categoryId: z.coerce.number().int().positive(),
});

function lirePlat(formData: FormData) {
  return schemaPlat.safeParse({
    nom: formData.get("nom"),
    description: formData.get("description") ?? "",
    prix: formData.get("prix"),
    emoji: formData.get("emoji") ?? "",
    categoryId: formData.get("categoryId"),
  });
}

async function categorieDuRestaurant(categoryId: number, restaurantId: number): Promise<boolean> {
  const [c] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.restaurantId, restaurantId)))
    .limit(1);
  return Boolean(c);
}

export async function creerPlat(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const analyse = lirePlat(formData);
  if (!analyse.success) retour("menu", "Produit invalide : vérifiez le nom et le prix (entier en FCFA).", true);
  if (!(await categorieDuRestaurant(analyse.data.categoryId, restaurant.id))) retour("menu", "Catégorie inconnue.", true);
  const image = lireChoixImage(formData);
  if (image.action === "invalide") retour("menu", "Photo invalide ou trop lourde (JPEG, PNG ou WebP).", true);

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${plats.ordre}), -1)::int` })
    .from(plats)
    .where(and(eq(plats.restaurantId, restaurant.id), eq(plats.categoryId, analyse.data.categoryId)));
  await db.insert(plats).values({
    restaurantId: restaurant.id,
    categoryId: analyse.data.categoryId,
    nom: analyse.data.nom,
    description: analyse.data.description || null,
    prix: analyse.data.prix,
    emoji: analyse.data.emoji || null,
    image: image.action === "definir" ? image.valeur : null,
    disponible: true,
    ordre: (max ?? -1) + 1,
  });
  retour("menu", `« ${analyse.data.nom} » ajouté au menu.`);
}

export async function modifierPlat(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const analyse = lirePlat(formData);
  if (!analyse.success) retour("menu", "Produit invalide : vérifiez le nom et le prix (entier en FCFA).", true);
  if (!(await categorieDuRestaurant(analyse.data.categoryId, restaurant.id))) retour("menu", "Catégorie inconnue.", true);
  const image = lireChoixImage(formData);
  if (image.action === "invalide") retour("menu", "Photo invalide ou trop lourde (JPEG, PNG ou WebP).", true);

  await db
    .update(plats)
    .set({
      categoryId: analyse.data.categoryId,
      nom: analyse.data.nom,
      description: analyse.data.description || null,
      prix: analyse.data.prix,
      emoji: analyse.data.emoji || null,
      ...(image.action === "definir" ? { image: image.valeur } : image.action === "retirer" ? { image: null } : {}),
    })
    .where(and(eq(plats.id, lireId(formData)), eq(plats.restaurantId, restaurant.id)));
  retour("menu", "Produit modifié. Le menu client est à jour.");
}

export async function supprimerPlat(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  await db.delete(plats).where(and(eq(plats.id, lireId(formData)), eq(plats.restaurantId, restaurant.id)));
  retour("menu", "Produit supprimé.");
}

export async function basculerDisponible(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  await db
    .update(plats)
    .set({ disponible: sql`not ${plats.disponible}` })
    .where(and(eq(plats.id, lireId(formData)), eq(plats.restaurantId, restaurant.id)));
  revalidatePath("/admin", "layout");
  redirect("/admin/menu");
}

export async function deplacerPlat(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const id = lireId(formData);
  const [plat] = await db
    .select({ categoryId: plats.categoryId })
    .from(plats)
    .where(and(eq(plats.id, id), eq(plats.restaurantId, restaurant.id)))
    .limit(1);
  if (plat) {
    const liste = await db
      .select({ id: plats.id })
      .from(plats)
      .where(and(eq(plats.restaurantId, restaurant.id), eq(plats.categoryId, plat.categoryId)))
      .orderBy(asc(plats.ordre), asc(plats.id));
    await deplacer(liste, id, String(formData.get("direction")), (pid, ordre) =>
      db.update(plats).set({ ordre }).where(and(eq(plats.id, pid), eq(plats.restaurantId, restaurant.id))),
    );
  }
  revalidatePath("/admin", "layout");
  redirect("/admin/menu");
}

/* --------------------------------- Tables --------------------------------- */

const schemaTable = z.object({
  numero: z.coerce.number().int().min(1).max(9999),
  libelle: z.string().trim().max(40).optional(),
});

export async function creerTable(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const analyse = schemaTable.safeParse({ numero: formData.get("numero"), libelle: formData.get("libelle") ?? "" });
  if (!analyse.success) retour("tables", "Numéro de table invalide (1 à 9999).", true);

  const [existante] = await db
    .select({ id: tables.id })
    .from(tables)
    .where(and(eq(tables.restaurantId, restaurant.id), eq(tables.numero, analyse.data.numero)))
    .limit(1);
  if (existante) retour("tables", `La table ${analyse.data.numero} existe déjà.`, true);

  await db.insert(tables).values({ restaurantId: restaurant.id, numero: analyse.data.numero, libelle: analyse.data.libelle || null });
  retour("tables", `Table ${analyse.data.numero} ajoutée. Son QR code est prêt.`);
}

export async function supprimerTable(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  await db.delete(tables).where(and(eq(tables.id, lireId(formData)), eq(tables.restaurantId, restaurant.id)));
  retour("tables", "Table supprimée. Son QR code ne fonctionne plus.");
}

/* --------------------------- Commandes (patron) --------------------------- */

/** Ajoute `?cle=valeur` (ou `&cle=valeur`) à une adresse relative. */
function ajouterParametre(url: string, cle: string, valeur: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}${cle}=${encodeURIComponent(valeur)}`;
}

/** Redirection de retour sûre : uniquement vers une page de l'administration. */
function urlRetour(formData: FormData, defaut: string): string {
  const demande = String(formData.get("retour") ?? "");
  return demande.startsWith("/admin/") ? demande : defaut;
}

export async function changerStatutAdmin(formData: FormData): Promise<void> {
  const { restaurant, session } = await exigerAdmin();
  const statut = z.enum(STATUTS_COMMANDE).safeParse(formData.get("statut"));
  const destination = urlRetour(formData, "/admin/commandes");
  if (!statut.success) redirect(destination);
  let refus: string | null = null;
  try {
    await changerStatutCommande(restaurant.id, lireId(formData), statut.data, "patron", session.uid);
  } catch (e) {
    if (!(e instanceof ErreurHttp)) throw e;
    refus = e.message;
  }
  revalidatePath("/admin", "layout");
  redirect(refus ? ajouterParametre(destination, "erreur", refus) : destination);
}

export async function encaisserAdmin(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const destination = urlRetour(formData, "/admin/commandes");
  let refus: string | null = null;
  try {
    await encaisserCash(restaurant.id, lireId(formData), "patron");
  } catch (e) {
    if (!(e instanceof ErreurHttp)) throw e;
    refus = e.message;
  }
  revalidatePath("/admin", "layout");
  redirect(refus ? ajouterParametre(destination, "erreur", refus) : destination);
}

/* ----------------------------- Accès & paramètres ---------------------------- */

export async function changerCodeServeur(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{4,12}$/.test(code)) retour("parametres", "Le code serveur doit contenir 4 à 12 chiffres.", true);

  const codeHash = await hacher(code);
  const [existant] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(and(eq(utilisateurs.restaurantId, restaurant.id), eq(utilisateurs.role, "serveur"), eq(utilisateurs.identifiant, "serveur")))
    .limit(1);
  if (existant) {
    await db.update(utilisateurs).set({ codeHash }).where(eq(utilisateurs.id, existant.id));
  } else {
    await db.insert(utilisateurs).values({ restaurantId: restaurant.id, role: "serveur", identifiant: "serveur", codeHash });
  }
  retour("parametres", "Code commun serveur mis à jour. Les appareils connectés restent connectés.");
}

export async function changerCodeCuisine(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{4,12}$/.test(code)) retour("parametres", "Le code cuisine doit contenir 4 à 12 chiffres.", true);

  const codeHash = await hacher(code);
  const [existant] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(and(eq(utilisateurs.restaurantId, restaurant.id), eq(utilisateurs.role, "cuisine"), eq(utilisateurs.identifiant, "cuisine")))
    .limit(1);
  if (existant) {
    await db.update(utilisateurs).set({ codeHash }).where(eq(utilisateurs.id, existant.id));
  } else {
    await db.insert(utilisateurs).values({ restaurantId: restaurant.id, role: "cuisine", identifiant: "cuisine", codeHash });
  }
  retour("parametres", "Code commun cuisine mis à jour. Les tablettes déjà connectées restent connectées.");
}

/* ------------------------- Équipe (cuisiniers et serveurs) ------------------------- */

const ROLES_EQUIPE = ["cuisine", "serveur"] as const;
/** Identifiants réservés : « cuisine » et « serveur » désignent les comptes communs, « patron » le patron. */
const IDENTIFIANTS_RESERVES = ["patron", "cuisine", "serveur"];

/** Ajoute un cuisinier ou un serveur avec son prénom et son code personnel. */
export async function creerMembreEquipe(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const role = String(formData.get("role") ?? "");
  if (role !== "cuisine" && role !== "serveur") retour("parametres", "Choisissez cuisine ou serveur.", true);

  // Le prénom sert d'identifiant : minuscules, espaces simples (la connexion applique la même règle).
  const prenom = String(formData.get("prenom") ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  if (prenom.length < 2 || prenom.length > 30 || !/^\p{L}[\p{L}' -]*$/u.test(prenom)) {
    retour("parametres", "Le prénom doit faire 2 à 30 lettres (sans chiffres).", true);
  }
  if (IDENTIFIANTS_RESERVES.includes(prenom)) retour("parametres", "Ce prénom est réservé, choisissez-en un autre.", true);

  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{4,12}$/.test(code)) retour("parametres", "Le code doit contenir 4 à 12 chiffres.", true);

  const [existant] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(and(eq(utilisateurs.restaurantId, restaurant.id), eq(utilisateurs.identifiant, prenom)))
    .limit(1);
  if (existant) retour("parametres", "Ce prénom existe déjà. Ajoutez une initiale (ex : Awa K).", true);

  const codeHash = await hacher(code);
  try {
    await db.insert(utilisateurs).values({ restaurantId: restaurant.id, role, identifiant: prenom, codeHash });
  } catch {
    retour("parametres", "Impossible d'ajouter ce membre (prénom déjà utilisé ?).", true);
  }
  retour("parametres", `Membre ajouté à l'équipe ${role === "cuisine" ? "cuisine" : "serveur"}.`);
}

/** Cherche un membre de l'équipe (cuisine ou serveur) du restaurant du patron. */
async function membreEquipe(restaurantId: number, id: number) {
  const [membre] = await db
    .select()
    .from(utilisateurs)
    .where(and(eq(utilisateurs.id, id), eq(utilisateurs.restaurantId, restaurantId), inArray(utilisateurs.role, [...ROLES_EQUIPE])))
    .limit(1);
  return membre ?? null;
}

/** Change le code personnel d'un membre de l'équipe. */
export async function changerCodeMembre(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{4,12}$/.test(code)) retour("parametres", "Le code doit contenir 4 à 12 chiffres.", true);
  const membre = await membreEquipe(restaurant.id, lireId(formData));
  if (!membre) retour("parametres", "Membre introuvable.", true);
  await db.update(utilisateurs).set({ codeHash: await hacher(code) }).where(eq(utilisateurs.id, membre.id));
  retour("parametres", "Code mis à jour.");
}

/** Désactive ou réactive un membre : un compte désactivé ne peut plus entrer, son historique reste. */
export async function basculerMembre(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const membre = await membreEquipe(restaurant.id, lireId(formData));
  if (!membre) retour("parametres", "Membre introuvable.", true);
  await db.update(utilisateurs).set({ actif: !membre.actif }).where(eq(utilisateurs.id, membre.id));
  retour("parametres", membre.actif ? "Compte désactivé : il ne peut plus se connecter." : "Compte réactivé.");
}

export async function changerMotDePasse(formData: FormData): Promise<void> {
  const { session } = await exigerAdmin();
  const actuel = String(formData.get("actuel") ?? "");
  const nouveau = String(formData.get("nouveau") ?? "");
  if (nouveau.length < 8 || nouveau.length > 72) retour("parametres", "Le nouveau mot de passe doit faire au moins 8 caractères.", true);

  const [utilisateur] = await db.select().from(utilisateurs).where(eq(utilisateurs.id, session.uid)).limit(1);
  if (!utilisateur || !(await verifierSecret(actuel, utilisateur.codeHash))) {
    retour("parametres", "Mot de passe actuel incorrect.", true);
  }
  await db.update(utilisateurs).set({ codeHash: await hacher(nouveau) }).where(eq(utilisateurs.id, session.uid));
  retour("parametres", "Mot de passe modifié.");
}

const schemaPresentation = z.object({
  nom: z.string().trim().min(1).max(80),
  devise: z.string().trim().min(1).max(8),
  slogan: z.string().trim().max(120).optional(),
  description: z.string().trim().max(400).optional(),
  adresse: z.string().trim().max(160).optional(),
  telephone: z.string().trim().max(30).optional(),
});

export async function majPresentation(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const analyse = schemaPresentation.safeParse({
    nom: formData.get("nom"),
    devise: formData.get("devise") || "FCFA",
    slogan: formData.get("slogan") ?? "",
    description: formData.get("description") ?? "",
    adresse: formData.get("adresse") ?? "",
    telephone: formData.get("telephone") ?? "",
  });
  if (!analyse.success) retour("parametres", "Informations invalides : vérifiez le nom du restaurant.", true);
  const logo = lireChoixImage(formData);
  if (logo.action === "invalide") retour("parametres", "Logo invalide ou trop lourd (JPEG, PNG ou WebP).", true);

  await getReglages(restaurant.id);
  await db
    .update(restaurants)
    .set({
      nom: analyse.data.nom,
      devise: analyse.data.devise,
      ...(logo.action === "definir" ? { logo: logo.valeur } : logo.action === "retirer" ? { logo: null } : {}),
    })
    .where(eq(restaurants.id, restaurant.id));
  await db
    .update(reglagesRestaurant)
    .set({
      slogan: analyse.data.slogan || null,
      description: analyse.data.description || null,
      adresse: analyse.data.adresse || null,
      telephone: analyse.data.telephone || null,
      misAJourLe: new Date(),
    })
    .where(eq(reglagesRestaurant.restaurantId, restaurant.id));
  retour("parametres", "Présentation enregistrée. Elle apparaît sur le menu client.");
}

export async function majPaiements(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const accepteCash = formData.get("accepteCash") === "on";
  const accepteMobileMoney = formData.get("accepteMobileMoney") === "on";
  if (!accepteCash && !accepteMobileMoney) retour("parametres", "Gardez au moins un moyen de paiement.", true);
  const numero = String(formData.get("numeroMobileMoney") ?? "").trim().slice(0, 30);

  await getReglages(restaurant.id);
  await db
    .update(reglagesRestaurant)
    .set({ accepteCash, accepteMobileMoney, misAJourLe: new Date() })
    .where(eq(reglagesRestaurant.restaurantId, restaurant.id));
  await db.update(restaurants).set({ numeroMobileMoney: numero || null }).where(eq(restaurants.id, restaurant.id));
  retour("parametres", "Moyens de paiement enregistrés.");
}

export async function majWhatsApp(formData: FormData): Promise<void> {
  const { restaurant } = await exigerAdmin();
  const saisi = String(formData.get("whatsapp") ?? "").trim();
  const chiffres = saisi ? normaliserNumeroWhatsApp(saisi) : null;
  if (saisi && !chiffres) retour("parametres", "Numéro WhatsApp invalide : indiquez l'indicatif pays (ex : +229 …).", true);

  await getReglages(restaurant.id);
  await db
    .update(reglagesRestaurant)
    .set({ whatsappDinetech: chiffres ? `+${chiffres}` : null, misAJourLe: new Date() })
    .where(eq(reglagesRestaurant.restaurantId, restaurant.id));
  retour("parametres", chiffres ? "Numéro WhatsApp enregistré : le bouton apparaît en bas des pages publiques." : "Numéro WhatsApp supprimé : le bouton est masqué.");
}
