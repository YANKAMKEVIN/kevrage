/** Dimensions logiques : tout le jeu est simulé dans un écran de 640 × 360. */
export const VIEW_W = 640;
export const VIEW_H = 360;
/** Haut de la bande de sol à l'écran ; la profondeur y va de 0 (fond) à DEPTH (devant). */
export const FLOOR_TOP = 236;
export const DEPTH = 112;
export const GRAVITY = 0.62;
export const TICK = 1 / 60;
/** Tolérance de profondeur par défaut pour qu'un coup touche. */
export const DEPTH_TOL = 13;
export const MAX_PLAYERS = 2;
