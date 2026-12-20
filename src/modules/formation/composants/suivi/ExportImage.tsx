"use client";

import { useState } from "react";
import { ImageDown } from "lucide-react";

const PROPRIETES = ["fill", "stroke", "stroke-width", "stroke-dasharray", "fill-opacity", "opacity", "font-size", "font-family", "font-weight"] as const;

/**
 * Export PNG d'un graphique SVG (F3-36) : les couleurs de la charte (variables CSS) sont figées dans une copie,
 * sur le fond de la surface courante, puis rendues à 2× pour rester nettes.
 */
export function ExportImage({ cible, nom }: { cible: string; nom: string }) {
  const [erreur, setErreur] = useState<string | null>(null);
  const exporter = async () => {
    setErreur(null);
    const svg = document.getElementById(cible) as SVGSVGElement | null;
    if (!svg) return setErreur("Graphique introuvable.");
    const copie = svg.cloneNode(true) as SVGSVGElement;
    const origines = svg.querySelectorAll("*");
    copie.querySelectorAll("*").forEach((el, i) => {
      const style = getComputedStyle(origines[i]);
      for (const p of PROPRIETES) (el as SVGElement).style.setProperty(p, style.getPropertyValue(p));
    });
    const vb = svg.viewBox.baseVal;
    const fond = getComputedStyle(svg.closest(".viz-formation") ?? document.body).getPropertyValue("--surface") || "#131a36";
    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", String(vb.x));
    rect.setAttribute("y", String(vb.y));
    rect.setAttribute("width", String(vb.width));
    rect.setAttribute("height", String(vb.height));
    rect.setAttribute("fill", fond.trim());
    copie.insertBefore(rect, copie.firstChild);
    copie.setAttribute("width", String(vb.width * 2));
    copie.setAttribute("height", String(vb.height * 2));
    copie.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copie)], { type: "image/svg+xml" }));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = vb.width * 2;
      canvas.height = vb.height * 2;
      canvas.getContext("2d")!.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${nom.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}.png`;
      a.click();
    };
    img.onerror = () => setErreur("Export impossible dans ce navigateur.");
    img.src = url;
  };
  return (
    <span className="inline-flex flex-col">
      <button type="button" onClick={exporter} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-bord-champ px-2 text-xs hover:bg-surface-2">
        <ImageDown size={14} aria-hidden="true" />
        Image (PNG)
      </button>
      {erreur && (
        <span role="alert" className="text-xs text-erreur">
          {erreur}
        </span>
      )}
    </span>
  );
}
