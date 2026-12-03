/** Logo DineTech : pictogramme « QR + couvert » et nom. `clair` = version pour fond foncé. */
export function LogoDineTech({ clair = false, className = "" }: { clair?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 40 40" width="34" height="34" role="img" aria-label="DineTech" className="shrink-0">
        <rect width="40" height="40" rx="10" fill={clair ? "#f1e8d5" : "#1f4a38"} />
        <g fill={clair ? "#1f4a38" : "#f1e8d5"}>
          <rect x="8" y="8" width="9" height="9" rx="2" />
          <rect x="23" y="8" width="9" height="9" rx="2" />
          <rect x="8" y="23" width="9" height="9" rx="2" />
        </g>
        <g fill="#b8532f">
          <rect x="23" y="23" width="4" height="4" rx="1" />
          <rect x="28" y="28" width="4" height="4" rx="1" />
          <rect x="28" y="23" width="4" height="4" rx="1" opacity=".55" />
          <rect x="23" y="28" width="4" height="4" rx="1" opacity=".55" />
        </g>
      </svg>
      <span className={`font-display text-xl font-semibold tracking-tight ${clair ? "text-white" : "text-foret-fonce"}`}>
        Dine<span className={clair ? "text-[#f0b79c]" : "text-terracotta"}>Tech</span>
      </span>
    </span>
  );
}
