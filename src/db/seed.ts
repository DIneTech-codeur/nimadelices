/**
 * `npm run db:seed` - crée le restaurant Nima Délices (une seule fois).
 *
 * Sécurité : si le restaurant existe déjà, le script s'arrête sans rien modifier ni supprimer.
 * Mot de passe patron : variable SEED_PATRON_PASSWORD (8 caractères minimum), sinon un mot de
 * passe aléatoire est généré et affiché une seule fois à la fin. Le patron peut ensuite le
 * changer dans Espace patron > Paramètres.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";

const SLUG = "nima-delices";
const NOM = "Nima Délices";
const NB_TABLES = 5;

type PlatSeed = { nom: string; prix: number; emoji: string };
type CategorieSeed = { nom: string; plats: PlatSeed[] };

/** Prix PROVISOIRES : le patron les corrige dans Espace patron > Menu avant l'ouverture. */
const MENU: CategorieSeed[] = [
  {
    nom: "Plats",
    plats: [
      { nom: "Chawarma", prix: 1500, emoji: "🌯" },
      { nom: "Panini", prix: 1000, emoji: "🥪" },
      { nom: "Spaghetti", prix: 1000, emoji: "🍝" },
    ],
  },
  {
    nom: "Laitages",
    plats: [
      { nom: "Dèguè Mil", prix: 500, emoji: "🥛" },
      { nom: "Lait caillé", prix: 500, emoji: "🥛" },
    ],
  },
  {
    nom: "Boissons",
    plats: [
      { nom: "Eau minérale", prix: 500, emoji: "💧" },
      { nom: "Sucrerie en canette", prix: 500, emoji: "🥤" },
    ],
  },
];

async function main() {
  const { eq } = await import("drizzle-orm");
  const { db, pool } = await import("./index");
  const { categories, plats, reglagesRestaurant, restaurants, tables, utilisateurs } = await import("./schema");
  const { hacher } = await import("../lib/auth/mots-de-passe");

  const [existant] = await db.select({ id: restaurants.id }).from(restaurants).where(eq(restaurants.slug, SLUG)).limit(1);
  if (existant) {
    console.log(`Le restaurant « ${NOM} » existe déjà : rien n'a été modifié.`);
    await pool.end();
    return;
  }

  const fourni = process.env.SEED_PATRON_PASSWORD?.trim();
  if (fourni && fourni.length < 8) throw new Error("SEED_PATRON_PASSWORD doit faire 8 caractères minimum.");
  const motDePasse = fourni || randomBytes(9).toString("base64url");
  const hashPatron = await hacher(motDePasse);

  await db.transaction(async (tx) => {
    const [resto] = await tx
      .insert(restaurants)
      .values({
        nom: NOM,
        slug: SLUG,
        logo: "/images/logo-nima.png",
        devise: "FCFA",
        numeroMobileMoney: null,
        actif: true,
        estDemo: false,
      })
      .returning();
    const restaurantId = resto!.id;

    await tx.insert(reglagesRestaurant).values({
      restaurantId,
      slogan: "Chawarma, panini, spaghetti et boissons fraîches",
      description:
        "Bienvenue chez Nima Délices, à Djougou. Choisissez vos plats depuis votre table, votre commande arrive directement en cuisine.",
      adresse: "Quartier Zongo, Djougou (à côté de la mosquée Cheik Tamimou)",
      telephone: "01 61 15 68 72",
      whatsappDinetech: "+2290191175358",
      accepteCash: true,
      // À activer dans Espace patron > Paramètres une fois FedaPay configuré (paiement réel).
      accepteMobileMoney: false,
    });

    await tx.insert(tables).values(Array.from({ length: NB_TABLES }, (_, i) => ({ restaurantId, numero: i + 1 })));

    for (const [indexCat, cat] of MENU.entries()) {
      const [categorie] = await tx.insert(categories).values({ restaurantId, nom: cat.nom, ordre: indexCat }).returning();
      await tx.insert(plats).values(
        cat.plats.map((p, indexPlat) => ({
          restaurantId,
          categoryId: categorie!.id,
          nom: p.nom,
          prix: p.prix,
          emoji: p.emoji,
          disponible: true,
          ordre: indexPlat,
        })),
      );
    }

    await tx.insert(utilisateurs).values({ restaurantId, role: "patron", identifiant: "patron", codeHash: hashPatron });
  });

  console.log(`✅ Restaurant créé : ${NOM} (${NB_TABLES} tables)`);
  console.log(`   Espace patron : /admin  (identifiant : patron)`);
  console.log(fourni ? "   Mot de passe : celui de SEED_PATRON_PASSWORD" : `   Mot de passe  : ${motDePasse}   (noter maintenant, il ne sera plus affiché)`);
  console.log("   Pense à corriger les prix du menu (provisoires) dans Espace patron > Menu.");
  await pool.end();
}

main().catch((erreur) => {
  console.error("❌ Échec du seed :", erreur);
  process.exit(1);
});
