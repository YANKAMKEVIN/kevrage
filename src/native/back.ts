export type BackAction = 'pause' | 'resume' | 'title' | 'exit' | 'none';

/** Que fait le bouton retour du téléphone ? En partie : pause, puis reprise ; sous-menus et
 * partie perdue : écran titre ; titre : sortie de l'appli. Entre deux niveaux et pendant la
 * saisie du score final, il ne fait rien (pas de partie perdue par accident). */
export function backAction(state: string, onTitle: boolean): BackAction {
  if (state === 'play') return 'pause';
  if (state === 'pause') return 'resume';
  if (state === 'over') return 'title';
  if (state === 'menu') return onTitle ? 'exit' : 'title';
  return 'none';
}
