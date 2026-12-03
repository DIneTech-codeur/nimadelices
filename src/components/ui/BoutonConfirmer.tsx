"use client";

import type { ReactNode } from "react";

/** Bouton de soumission qui demande confirmation avant d'envoyer le formulaire. */
export function BoutonConfirmer({
  message,
  className,
  children,
}: {
  message: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
