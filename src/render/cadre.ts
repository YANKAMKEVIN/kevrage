/**
 * Plein écran sur téléphone : la simulation garde sa fenêtre de 640 × 360, mais l'image s'étend à toute
 * la largeur d'un écran 19,5:9 au lieu de laisser deux bandes vides. Le décor, la pluie et le HUD
 * remplissent la bande élargie ; les ennemis s'y voient arriver. Sur écran tactile, la marge penche un peu à
 * droite, sous les boutons ; les boutons de verre laissent voir le combat au travers.
 */
import { VIEW_H, VIEW_W } from '../sim/constants';

/** Largeur visible au plus (en unités du monde) : au-delà, bandes latérales (décor peint trop court). */
export const LARGEUR_MAX = Math.round(VIEW_W * 1.33);

/**
 * Part de la marge placée à gauche de la fenêtre de jeu. Sur tactile, assez à gauche pour que le héros
 * n'apparaisse pas sous le joystick, le reste à droite sous les boutons.
 */
export const PART_GAUCHE = { tactile: 0.45, bureau: 0.5 };

export interface Cadrage {
  /** Largeur visible (unités du monde). */
  vw: number;
  /** Décalage de la fenêtre de jeu vers la droite (unités du monde). */
  ox: number;
  /** Échelle écran / monde (pixels CSS par unité). */
  k: number;
  /** Taille du canevas (pixels CSS). */
  cw: number;
  ch: number;
}

/** Cadrage d'un écran de `ww` × `wh` pixels CSS. */
export function cadrage(ww: number, wh: number, tactile: boolean): Cadrage {
  const vw = Math.max(VIEW_W, Math.min(LARGEUR_MAX, (VIEW_H * ww) / Math.max(1, wh)));
  const k = Math.min(ww / vw, wh / VIEW_H);
  const ox = (vw - VIEW_W) * (tactile ? PART_GAUCHE.tactile : PART_GAUCHE.bureau);
  return { vw, ox, k, cw: Math.floor(vw * k), ch: Math.floor(VIEW_H * k) };
}

/** Bande visible en coordonnées de la fenêtre de jeu (x0 ≤ 0, largeur w ≥ 640), partagée par le rendu. */
export const ECRAN = { x0: 0, w: VIEW_W };

export function regler(c: Pick<Cadrage, 'vw' | 'ox'>): void {
  ECRAN.x0 = -c.ox;
  ECRAN.w = c.vw;
}
