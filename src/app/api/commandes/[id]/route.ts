/**
 * GET   /api/commandes/[id]?t=jeton - suivi d'une commande (polling client, 4 s).
 *       Renvoie la commande, ou - une fois le suivi clos - uniquement de quoi afficher
 *       la page de remerciement (aucune donnée de commande).
 * PATCH /api/commandes/[id]          - { t, action: "passer_cash" | "recue" }
 *       "recue" : le client confirme avoir reçu sa commande (possible quand elle est « servie »).
 */
import { z } from "zod";
import { vueSuiviClient } from "@/lib/commandes/suivi-client";
import { chargerCommandeClient, confirmerReception, passerEnCash } from "@/lib/commandes/requetes";
import { ErreurHttp, reponseErreur } from "@/lib/erreurs";

export const dynamic = "force-dynamic";

type Contexte = { params: Promise<{ id: string }> };

function lireId(brut: string): number {
  const id = Number(brut);
  if (!Number.isInteger(id) || id <= 0) throw new ErreurHttp(404, "Commande introuvable.");
  return id;
}

export async function GET(requete: Request, { params }: Contexte) {
  try {
    const id = lireId((await params).id);
    const token = new URL(requete.url).searchParams.get("t") ?? "";
    if (!token) throw new ErreurHttp(403, "Lien de suivi invalide.");
    const commande = await chargerCommandeClient(id, token);
    if (!commande) throw new ErreurHttp(404, "Commande introuvable.");
    return Response.json(vueSuiviClient(commande, Date.now()), { headers: { "Cache-Control": "no-store" } });
  } catch (erreur) {
    return reponseErreur(erreur);
  }
}

const schemaPatch = z.discriminatedUnion("action", [
  z.object({ t: z.string().min(8), action: z.literal("passer_cash") }),
  z.object({ t: z.string().min(8), action: z.literal("recue") }),
]);

export async function PATCH(requete: Request, { params }: Contexte) {
  try {
    const id = lireId((await params).id);
    const analyse = schemaPatch.safeParse(await requete.json().catch(() => null));
    if (!analyse.success) throw new ErreurHttp(400, "Requête invalide.");

    if (analyse.data.action === "recue") {
      const commande = await confirmerReception(id, analyse.data.t);
      return Response.json(vueSuiviClient(commande, Date.now()), { headers: { "Cache-Control": "no-store" } });
    }
    const commande = await passerEnCash(id, analyse.data.t);
    return Response.json(vueSuiviClient(commande, Date.now()), { headers: { "Cache-Control": "no-store" } });
  } catch (erreur) {
    return reponseErreur(erreur);
  }
}
