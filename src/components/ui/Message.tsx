import { AlertTriangle, CheckCircle2 } from "lucide-react";

/** Bandeau de retour après une action (lu depuis ?ok=… ou ?erreur=…). */
export function Message({ ok, erreur }: { ok?: string | string[]; erreur?: string | string[] }) {
  const texteOk = typeof ok === "string" ? ok : undefined;
  const texteErreur = typeof erreur === "string" ? erreur : undefined;
  if (!texteOk && !texteErreur) return null;
  const Icone = texteErreur ? AlertTriangle : CheckCircle2;
  return (
    <p
      role={texteErreur ? "alert" : "status"}
      className={`anim-entree mb-5 flex items-start gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${
        texteErreur ? "bg-rouge-clair text-rouge" : "bg-menthe-clair text-foret"
      }`}
    >
      <Icone size={18} className="mt-0.5 shrink-0" aria-hidden />
      {texteErreur ?? texteOk}
    </p>
  );
}
