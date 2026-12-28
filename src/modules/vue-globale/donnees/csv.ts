/** CSV lisible par Excel en français : BOM, « ; », virgule décimale, formules neutralisées, guillemets doublés. */
import { neutraliserFormule } from "@/core/outils";

type Cellule = string | number | null;
const cellule = (v: Cellule) => (v === null ? "" : typeof v === "number" ? String(v).replace(".", ",") : `"${neutraliserFormule(v).replaceAll('"', '""')}"`);

export const versCsv = (lignes: Cellule[][]) => `\uFEFF${lignes.map((l) => l.map(cellule).join(";")).join("\r\n")}\r\n`;
