/** Bouton de l'assistant dans la barre supérieure : la recherche globale (Ctrl + K) l'actionne sans le dupliquer. */
export const CIBLE_ASSISTANT = "assistant";
export const ouvrirAssistant = () => document.querySelector<HTMLButtonElement>(`button[data-tour="${CIBLE_ASSISTANT}"]`)?.click();
