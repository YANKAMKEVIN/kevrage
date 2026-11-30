/**
 * Appli Android (Capacitor) : bouton retour du téléphone et mise en arrière-plan.
 *
 * Dans le navigateur, rien ne change (la pause quand l'onglet est caché est déjà gérée).
 * Dans l'appli, le bouton retour suit backAction() au lieu de fermer le jeu en plein combat.
 */
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { backAction } from './back';
import { VERSION } from './version';

export interface NativeHost {
  readonly state: string;
  pause(): void;
  resume(): void;
  title(): void;
}

/** Vrai dans l'appli Android. */
export const isNative = (): boolean => Capacitor.isNativePlatform();

/** Branche le bouton retour et la mise en arrière-plan (sans effet dans le navigateur). */
export function initNatif(app: NativeHost): void {
  if (!isNative()) return;
  document.documentElement.classList.add('natif');
  // Retour et arrière-plan : événements « kevretour » / « kevpause » / « kevreprise » envoyés au document
  // par MainActivity. Les écouteurs du plugin App peuvent être effacés par Capacitor au démarrage de la page.
  document.addEventListener('kevretour', () => {
    const a = backAction(app.state, !!document.getElementById('titre'));
    console.info(`KEVRAGE retour : ${a}`);
    if (a === 'pause') app.pause();
    else if (a === 'resume') app.resume();
    else if (a === 'title') app.title();
    else if (a === 'exit') void CapApp.exitApp();
  });
  // « pause » arrive dès que l'activité passe derrière (bouton accueil, appel) ; appStateChange
  // peut n'arriver qu'au retour dans l'appli.
  document.addEventListener('kevpause', () => app.pause());
  void CapApp.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) app.pause();
  });
  console.info(`KEVRAGE natif prêt v${VERSION}`);
}
