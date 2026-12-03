"use client";

import { Printer } from "lucide-react";

export function BoutonImprimer({ libelle = "Imprimer" }: { libelle?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-primaire">
      <Printer size={18} aria-hidden /> {libelle}
    </button>
  );
}
