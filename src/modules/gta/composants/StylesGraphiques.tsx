/**
 * Couleurs des graphiques GTA, par rôle (`.gta-viz`). Sombre par défaut, clair sous `data-theme="clair"`
 * (mécanisme de la charte). Les 4 teintes catégorielles suivent un ordre fixe, vérifié pour le daltonisme
 * sur les deux surfaces (#131a36 et #ffffff) ; elles ne reprennent pas les couleurs de statut.
 * En clair, l'orange, le vert d'eau et le jaune sont sous 3:1 : chaque segment a donc toujours une légende
 * avec sa valeur écrite (et le tableau du récapitulatif reste la vue détaillée).
 */
const CSS = `
.gta-viz {
  --viz-1: #338ced;
  --viz-2: #e76624;
  --viz-3: #00a888;
  --viz-4: #d28e05;
}
:root[data-theme="clair"] .gta-viz {
  --viz-1: #257de0;
  --viz-2: #f47230;
  --viz-3: #00b894;
  --viz-4: #f2a600;
}
`;

/** À rendre une fois par graphique : React ne garde qu'un exemplaire grâce à `href`. */
export function StylesGraphiques() {
  return (
    <style href="gta-viz" precedence="default">
      {CSS}
    </style>
  );
}
