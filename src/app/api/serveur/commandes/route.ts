/**
 * GET /api/serveur/commandes - liste pour l'espace serveur (polling 4 s).
 */
import { accesServeur } from "@/lib/auth/acces";
import { listerCommandesCuisine } from "@/lib/commandes/requetes";
import { reponseErreur } from "@/lib/erreurs";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const acces = await accesServeur();
    if (!acces) return Response.json({ ok: false, message: "Non autorisé." }, { status: 401 });

    const liste = await listerCommandesCuisine(acces.restaurant.id);
    return Response.json(
      { commandes: liste, heureServeur: Date.now() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (erreur) {
    return reponseErreur(erreur);
  }
}
