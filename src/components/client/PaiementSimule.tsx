"use client";

/**
 * Faux écran Mobile Money pour la démonstration (aucun argent réel).
 * Il appelle le webhook `/api/paiement/webhook/simule`, comme le ferait un vrai fournisseur.
 */
import { CheckCircle2, FlaskConical, Banknote, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatFCFA } from "@/lib/format";

type Props = {
  slug: string;
  commandeId: number;
  numeroCommande: string;
  token: string;
  reference: string;
  montant: number;
  devise: string;
  restaurantNom: string;
  numeroMobileMoney: string | null;
};

export function PaiementSimule(p: Props) {
  const router = useRouter();
  const [etat, setEtat] = useState<"repos" | "en_cours" | "erreur">("repos");
  const urlSuivi = `/restaurant/${p.slug}/commande/${p.commandeId}?t=${encodeURIComponent(p.token)}`;

  async function simuler(resultat: "reussi" | "echoue") {
    if (etat === "en_cours") return;
    setEtat("en_cours");
    try {
      const reponse = await fetch("/api/paiement/webhook/simule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: p.reference, resultat, token: p.token }),
      });
      if (!reponse.ok) throw new Error("Webhook refusé");
      router.push(urlSuivi);
    } catch {
      setEtat("erreur");
    }
  }

  async function passerEnCash() {
    if (etat === "en_cours") return;
    setEtat("en_cours");
    try {
      const reponse = await fetch(`/api/commandes/${p.commandeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ t: p.token, action: "passer_cash" }),
      });
      if (!reponse.ok) throw new Error("Échec");
      router.push(urlSuivi);
    } catch {
      setEtat("erreur");
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-md px-4 py-6">
      <p className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-ciel/50 bg-ciel-clair px-4 py-3 text-center text-sm font-semibold text-ciel">
        <FlaskConical size={16} aria-hidden /> Écran de démonstration : aucun argent réel n&apos;est débité.
      </p>

      <section className="carte anim-entree mt-4 overflow-hidden">
        <div className="bg-terracotta px-5 py-4 text-white">
          <p className="text-xs font-semibold tracking-wide uppercase opacity-80">Mobile Money</p>
          <p className="font-display text-xl font-semibold">Paiement marchand</p>
        </div>
        <div className="space-y-3 px-4 py-5 sm:px-5">
          <p className="text-center font-display text-3xl font-semibold text-foret-fonce sm:text-4xl">{formatFCFA(p.montant, p.devise)}</p>
          <dl className="divide-y divide-beige">
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-2.5">
              <dt className="text-encre-doux">Marchand</dt>
              <dd className="font-semibold">{p.restaurantNom}</dd>
            </div>
            {p.numeroMobileMoney && (
              <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-2.5">
                <dt className="text-encre-doux">Numéro</dt>
                <dd className="font-semibold">{p.numeroMobileMoney}</dd>
              </div>
            )}
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-2.5">
              <dt className="text-encre-doux">Commande</dt>
              <dd className="font-semibold">n° {p.numeroCommande}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-2.5">
              <dt className="text-encre-doux">Référence</dt>
              <dd className="font-mono text-xs break-all">{p.reference}</dd>
            </div>
          </dl>

          <div className="grid gap-3 pt-2">
            <button type="button" onClick={() => simuler("reussi")} disabled={etat === "en_cours"} className="btn btn-primaire btn-grand">
              <CheckCircle2 size={20} aria-hidden /> Simuler un paiement réussi
            </button>
            <button type="button" onClick={() => simuler("echoue")} disabled={etat === "en_cours"} className="btn btn-danger">
              <XCircle size={18} aria-hidden /> Simuler un échec
            </button>
            <button type="button" onClick={passerEnCash} disabled={etat === "en_cours"} className="btn btn-doux">
              <Banknote size={18} aria-hidden /> Payer en espèces au serveur à la place
            </button>
          </div>
          {etat === "erreur" && <p className="text-center text-sm font-semibold text-rouge">Le réseau est faible. Réessayez.</p>}
        </div>
      </section>

      <p className="mt-4 text-center text-sm text-encre-doux">
        En production, cet écran est remplacé par la page MTN MoMo / Moov Money du fournisseur (FedaPay ou KKiaPay).
      </p>
    </div>
  );
}
