/** Logo Nima Délices : emblème (cloche, burger, flamme) et nom. `clair` = version pour fond foncé. */
export function LogoNima({ clair = false, className = "" }: { clair?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo-nima.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full bg-beige-clair object-cover" />
      <span className={`font-display text-xl font-semibold tracking-tight ${clair ? "text-white" : "text-foret-fonce"}`}>
        Nima <span className={clair ? "text-[#f5b94a]" : "text-terracotta"}>Délices</span>
      </span>
    </span>
  );
}
