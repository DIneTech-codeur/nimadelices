/**
 * PATCH /api/serveur/commandes/[id]
 *   { action: "encaisser" }                  → cash reçu à la table (débloque la cuisine)
 *   { action: "statut", statut: "servie" }   → plat remis au client
 *
 * Le serveur ne prépare pas : tout autre statut est refusé (403).
 */
import { z } from "zod";
import { accesServeur } from "@/lib/auth/acces";
import { changerStatutCommande, encaisserCash } from "@/lib/commandes/requetes";
import { STATUTS_COMMANDE } from "@/lib/commandes/statuts";
import { ErreurHttp, reponseErreur } from "@/lib/erreurs";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("statut"), statut: z.enum(STATUTS_COMMANDE) }),
  z.object({ action: z.literal("encaisser") }),
]);

export async function PATCH(requete: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const acces = await accesServeur();
    if (!acces) return Response.json({ ok: false, message: "Non autorisé." }, { status: 401 });
    const role = acces.session.role === "patron" ? "patron" : "serveur";

    const commandeId = Number((await params).id);
    if (!Number.isInteger(commandeId)) throw new ErreurHttp(404, "Commande introuvable.");

    const analyse = schema.safeParse(await requete.json().catch(() => null));
    if (!analyse.success) throw new ErreurHttp(400, "Action invalide.");

    const commande =
      analyse.data.action === "statut"
        ? await changerStatutCommande(acces.restaurant.id, commandeId, analyse.data.statut, role, acces.session.uid)
        : await encaisserCash(acces.restaurant.id, commandeId, role);

    return Response.json(commande);
  } catch (erreur) {
    return reponseErreur(erreur);
  }
}
