import { ShoppingBag } from "lucide-react";

/**
 * Signe distinctif des commandes À DISTANCE, affiché sur TOUTES les cartes
 * (cuisine, serveur, patron) et sur le suivi du client : impossible de confondre
 * une commande passée au restaurant et une commande à emporter.
 */
export function BadgeDistance({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className="badge border border-ciel/40 bg-ciel-clair text-ciel"
      title="Commande passée à distance : retrait au comptoir, paiement en ligne"
    >
      <ShoppingBag size={compact ? 12 : 13} aria-hidden />
      {compact ? "DISTANCE" : "À DISTANCE · RETRAIT"}
    </span>
  );
}
