"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * `Link` préchargé à l'intention seulement (survol, focus clavier, toucher), et non dès qu'il est visible :
 * évite une rafale de requêtes sur les pages qui affichent beaucoup de liens. Mêmes propriétés que `Link`.
 */
export function LienSurvol({ onMouseEnter, onFocus, onTouchStart, ...props }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [vise, setVise] = useState(false);
  return (
    <Link
      {...props}
      prefetch={vise ? null : false}
      onMouseEnter={(e) => {
        setVise(true);
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        setVise(true);
        onFocus?.(e);
      }}
      onTouchStart={(e) => {
        setVise(true);
        onTouchStart?.(e);
      }}
    />
  );
}
