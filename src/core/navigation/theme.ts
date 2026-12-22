export type Theme = "sombre" | "clair";
export const CLE_THEME = "leonida-theme";

export const lireTheme = (): Theme =>
  document.documentElement.dataset.theme === "clair" ? "clair" : "sombre";

export function appliquerTheme(theme: Theme) {
  if (theme === "clair") document.documentElement.dataset.theme = "clair";
  else delete document.documentElement.dataset.theme;
}

/** Change de mode et mémorise le choix dans le navigateur. */
export function basculerTheme() {
  const theme = lireTheme() === "clair" ? "sombre" : "clair";
  appliquerTheme(theme);
  try {
    localStorage.setItem(CLE_THEME, theme);
  } catch {
    // Stockage bloqué par le navigateur : le thème vaut pour cette page.
  }
}

/** Exécuté avant le premier affichage : évite un éclair sombre quand le mode clair est enregistré. */
export const SCRIPT_THEME = `try{if(localStorage.getItem("${CLE_THEME}")==="clair")document.documentElement.dataset.theme="clair"}catch(e){}`;
