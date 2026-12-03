/**
 * POST /api/commandes - le client envoie sa commande.
 * Le corps ne contient AUCUN prix : identifiants de plats + quantités seulement.
 */
import { z } from "zod";
import { creerCommande } from "@/lib/commandes/creer";
import { MODES_PAIEMENT } from "@/lib/commandes/statuts";
import { ErreurCommande, QUANTITE_MAX } from "@/lib/commandes/total";
import { ErreurHttp, reponseErreur } from "@/lib/erreurs";
import { autoriserRequete, ipDepuisRequete } from "@/lib/rate-limit";
import { getBaseUrl } from "@/lib/url";

export const dynamic = "force-dynamic";

const schemaCommande = z.object({
  slug: z.string().min(1).max(100),
  tableNumero: z.number().int().positive().max(9999).optional(),
  /** Commande à distance (à emporter) : paiement Mobile Money obligatoire. */
  aEmporter: z.boolean().optional(),
  lignes: z
    .array(z.object({ platId: z.number().int().positive(), quantite: z.number().int().min(1).max(QUANTITE_MAX) }))
    .min(1)
    .max(50),
  note: z.string().max(300).optional(),
  nomClient: z.string().trim().max(30).optional(),
  modePaiement: z.enum(MODES_PAIEMENT),
  clientToken: z.string().min(8).max(120),
});

export async function POST(requete: Request) {
  try {
    // Rafales depuis une même IP : 20 commandes / minute maximum.
    if (!autoriserRequete(`ip:${ipDepuisRequete(requete)}`, 20, 60_000)) {
      throw new ErreurHttp(429, "Trop de demandes. Patientez une minute.");
    }

    const corps = await requete.json().catch(() => null);
    const analyse = schemaCommande.safeParse(corps);
    if (!analyse.success) throw new ErreurHttp(400, "Commande invalide. Actualisez la page et réessayez.");

    const resultat = await creerCommande({ ...analyse.data, baseUrl: await getBaseUrl() });
    return Response.json({ ok: true, ...resultat }, { status: resultat.dejaExistante ? 200 : 201 });
  } catch (erreur) {
    if (erreur instanceof ErreurCommande) {
      return Response.json({ ok: false, code: erreur.code, message: erreur.message }, { status: 422 });
    }
    return reponseErreur(erreur);
  }
}
