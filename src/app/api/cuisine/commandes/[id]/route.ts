/**
 * PATCH /api/cuisine/commandes/[id]
 *   { action: "statut", statut: "en_preparation" | "prete" | "annulee" }
 *
 * La cuisine prépare, elle ne quitte pas ses fourneaux :
 *  - elle ne peut PAS encaisser le cash (réservé au serveur) → 403 ;
 *  - elle ne peut PAS marquer « servie » (réservé au serveur) → 403 ;
 *  - elle ne peut PAS lancer la préparation d'une commande non payée → 409.
 * Le restaurant vient de la session : impossible de toucher la commande d'un autre restaurant.
 */
import { z } from "zod";
import { accesCuisine } from "@/lib/auth/acces";
import { MESSAGE_REFUS_ENCAISSEMENT, roleAutoriseEncaissement } from "@/lib/commandes/permissions";
import { changerStatutCommande } from "@/lib/commandes/requetes";
import { STATUTS_COMMANDE } from "@/lib/commandes/statuts";
import { ErreurHttp, reponseErreur } from "@/lib/erreurs";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("statut"), statut: z.enum(STATUTS_COMMANDE) }),
  z.object({ action: z.literal("encaisser") }),
]);

export async function PATCH(requete: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const acces = await accesCuisine();
    if (!acces) return Response.json({ ok: false, message: "Non autorisé." }, { status: 401 });
    const role = acces.session.role === "patron" ? "patron" : "cuisine";

    const commandeId = Number((await params).id);
    if (!Number.isInteger(commandeId)) throw new ErreurHttp(404, "Commande introuvable.");

    const analyse = schema.safeParse(await requete.json().catch(() => null));
    if (!analyse.success) throw new ErreurHttp(400, "Action invalide.");

    if (analyse.data.action === "encaisser") {
      // La cuisine n'encaisse jamais : le serveur s'en charge à la table.
      if (!roleAutoriseEncaissement(role)) throw new ErreurHttp(403, MESSAGE_REFUS_ENCAISSEMENT);
      throw new ErreurHttp(400, "L'encaissement se fait depuis l'espace serveur.");
    }

    const commande = await changerStatutCommande(acces.restaurant.id, commandeId, analyse.data.statut, role, acces.session.uid);
    return Response.json(commande);
  } catch (erreur) {
    return reponseErreur(erreur);
  }
}
