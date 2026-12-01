export type Theme = "sombre" | "clair";
export const CLE_THEME = "leonida-theme";

export const lireTheme = (): Theme =>
  document.documentElement.dataset.theme === "clair" ? "clair" : "sombre";

export function appliquerTheme(theme: Theme) {
  if (theme === "clair") document.documentElement.dataset.theme = "clair";
  else delete document.documentElement.dataset.theme;
}

/** Exécuté avant le premier affichage : évite un éclair sombre quand le mode clair est enregistré. */
export const SCRIPT_THEME = `try{if(localStorage.getItem("${CLE_THEME}")==="clair")document.documentElement.dataset.theme="clair"}catch(e){}`;
