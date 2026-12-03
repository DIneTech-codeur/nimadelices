import { MessageCircle } from "lucide-react";
import { LogoDineTech } from "./LogoDineTech";

/**
 * Pied de page des interfaces publiques : « Propulsé par DineTech ».
 * Le bouton WhatsApp n'apparaît que si un numéro valide est configuré
 * (Admin → Paramètres ou variable DINETECH_WHATSAPP) : aucun numéro n'est inventé.
 */
export function PiedDePage({ whatsappLien, sombre = false }: { whatsappLien: string | null; sombre?: boolean }) {
  return (
    <footer
      className={`no-print mt-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-3 px-4 py-6 text-sm ${
        sombre ? "text-white/80" : "text-encre-doux"
      }`}
    >
      <span className="inline-flex items-center gap-2">
        Propulsé par <LogoDineTech clair={sombre} className="scale-90" />
      </span>
      {whatsappLien && (
        <a
          href={whatsappLien}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-petit border border-[#25a15a] bg-[#25a15a] text-white hover:brightness-110"
        >
          <MessageCircle size={16} aria-hidden /> Contacter DineTech sur WhatsApp
        </a>
      )}
    </footer>
  );
}
