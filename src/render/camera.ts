/**
 * Caméra de combat : quand les coups s'échangent, l'image se resserre (jusqu'à ×1,28) sur la mêlée et la
 * garde au centre de la zone libre entre le joystick et les boutons ; un coup lourd la fait cogner un
 * instant (+4 %). En marche, elle revient au plan large. La simulation n'est pas touchée : c'est une
 * transformation de l'image, bornée pour ne jamais montrer de vide hors du décor ni couper le sol.
 * Fonctions pures, testées dans tests/camera.test.ts ; renderer.ts les applique.
 */
import { FLOOR_TOP, VIEW_H } from '../sim/constants';

/** Resserrement maximal pendant un combat. */
export const ZOOM_MAX = 1.28;
/** Distance (unités du monde) en deçà de laquelle un ennemi est « au contact ». */
export const CONTACT = 240;
/** Marge gardée de chaque côté des combattants (unités du monde, avant zoom). */
export const MARGE = 90;
/** Impulsion de zoom sur un coup lourd, et sur le K.O. d'un boss. */
export const COGNE = { lourd: 0.04, boss: 0.1 };

export interface Combattant {
  /** Abscisse à l'écran (monde moins caméra). */
  x: number;
  /** Profondeur (0 au fond, croissante vers l'avant). */
  y: number;
  hero: boolean;
}

export interface Bande {
  /** Bord gauche de la bande visible (unités du monde, ≤ 0) et sa largeur. */
  x0: number;
  w: number;
  /** Part de la bande où placer le centre de la mêlée (0,5 = milieu). */
  centre: number;
}

export interface Visee {
  zoom: number;
  /** Point de la mêlée (coordonnées écran avant zoom) qui reste fixe… */
  fx: number;
  /** …et l'endroit de l'écran où il est posé. */
  sx: number;
  /** Ordonnée fixe du zoom (près du sol, pour ne jamais le couper). */
  ay: number;
}

/** Plan large : aucune transformation. */
export function planLarge(b: Bande): Visee {
  const c = b.x0 + b.w * b.centre;
  return { zoom: 1, fx: c, sx: c, ay: VIEW_H };
}

/** Cadrage visé pour cette image : resserré sur les héros et les ennemis au contact, sinon plan large. */
export function viser(combattants: readonly Combattant[], b: Bande): Visee {
  const heros = combattants.filter((c) => c.hero);
  if (!heros.length) return planLarge(b);
  const hx = heros.reduce((s, c) => s + c.x, 0) / heros.length;
  const proches = combattants.filter((c) => !c.hero && Math.abs(c.x - hx) < CONTACT);
  if (!proches.length) return planLarge(b);
  const groupe = [...heros, ...proches];
  const min = Math.min(...groupe.map((c) => c.x));
  const max = Math.max(...groupe.map((c) => c.x));
  const etendue = max - min + MARGE * 2;
  const zoom = Math.max(1, Math.min(ZOOM_MAX, b.w / etendue));
  const pieds = Math.max(...groupe.map((c) => FLOOR_TOP + c.y));
  return borner({ zoom, fx: (min + max) / 2, sx: b.x0 + b.w * b.centre, ay: Math.min(VIEW_H, pieds + 14) }, b);
}

/**
 * Garde l'image dans la bande : la partie visible, une fois zoomée, ne sort jamais du décor.
 * Visible : de fx - (sx - x0)/zoom à fx + (x0 + w - sx)/zoom.
 */
export function borner(v: Visee, b: Bande): Visee {
  const zoom = Math.max(1, v.zoom);
  const gauche = (v.sx - b.x0) / zoom;
  const droite = (b.x0 + b.w - v.sx) / zoom;
  const fx = Math.max(b.x0 + gauche, Math.min(b.x0 + b.w - droite, v.fx));
  const ay = Math.max(0, Math.min(VIEW_H, v.ay));
  return { zoom, fx, sx: v.sx, ay };
}

/** Rapproche le cadrage courant du cadrage visé (lissage par image), puis le borne. */
export function suivre(cur: Visee, cible: Visee, b: Bande, k = 0.06): Visee {
  const l = (a: number, c: number, f: number) => a + (c - a) * f;
  return borner({ zoom: l(cur.zoom, cible.zoom, k), fx: l(cur.fx, cible.fx, k * 1.6), sx: l(cur.sx, cible.sx, k), ay: l(cur.ay, cible.ay, k) }, b);
}

/** Position à l'écran d'un point de l'image avant zoom. */
export function versEcran(v: Visee, x: number, y: number): { x: number; y: number } {
  return { x: v.sx + (x - v.fx) * v.zoom, y: v.ay + (y - v.ay) * v.zoom };
}
