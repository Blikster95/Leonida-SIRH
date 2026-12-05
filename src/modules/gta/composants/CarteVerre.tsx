/** Carte « verre dépoli » de la charte : surface translucide floutée, contour fin. */
export function CarteVerre({
  as: Balise = "div",
  className = "",
  children,
  ...reste
}: { as?: "div" | "section" | "article"; className?: string; children: React.ReactNode } & React.HTMLAttributes<HTMLElement>) {
  return (
    <Balise
      {...reste}
      className={`rounded-2xl border border-bord bg-surface/70 shadow-[0_8px_32px_rgb(5_8_22/0.25)] backdrop-blur-md ${className}`}
    >
      {children}
    </Balise>
  );
}
