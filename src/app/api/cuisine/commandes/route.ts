/** GET /api/cuisine/commandes - liste pour l'écran cuisine (polling toutes les 4 s). Restaurant déduit de la session. */
import { accesCuisine } from "@/lib/auth/acces";
import { listerCommandesCuisine } from "@/lib/commandes/requetes";
import { reponseErreur } from "@/lib/erreurs";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const acces = await accesCuisine();
    if (!acces) return Response.json({ ok: false, message: "Non autorisé." }, { status: 401 });

    const liste = await listerCommandesCuisine(acces.restaurant.id);
    return Response.json({ commandes: liste, heureServeur: Date.now() }, { headers: { "Cache-Control": "no-store" } });
  } catch (erreur) {
    return reponseErreur(erreur);
  }
}
