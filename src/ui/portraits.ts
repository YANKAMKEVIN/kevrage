import type { HeroId } from '../sim/types';

/**
 * Cadrage de chaque héros dans l'illustration titre (titre.jpg), en fractions de l'image.
 * Les cartes de sélection affichent ce buste peint plutôt qu'un dessin vectoriel.
 */
export interface Crop {
  /** Bord gauche (0..1). */
  x: number;
  /** Bord haut (0..1). */
  y: number;
  /** Largeur (0..1) ; la hauteur se déduit du rapport de la carte. */
  w: number;
}

/** Rapport largeur/hauteur de l'illustration titre (2400×1355). */
export const TITLE_RATIO = 2400 / 1355;

export const PORTRAITS: Record<HeroId, Crop> = {
  ayo: { x: 0.267, y: 0.103, w: 0.2 },
  bassek: { x: 0.4, y: 0.037, w: 0.2 },
  lina: { x: 0.562, y: 0.096, w: 0.2 },
};

/** Hauteur du cadrage (fraction de l'image) pour une carte de rapport `cardRatio` (largeur/hauteur). */
export const cropHeight = (c: Crop, cardRatio: number): number => (c.w * TITLE_RATIO) / cardRatio;

/** Propriétés CSS background-size / background-position qui montrent exactement le cadrage. */
export const portraitStyle = (c: Crop, cardRatio = 1): { size: string; position: string } => {
  const h = cropHeight(c, cardRatio);
  const px = c.w >= 1 ? 0 : (c.x / (1 - c.w)) * 100;
  const py = h >= 1 ? 0 : (c.y / (1 - h)) * 100;
  return { size: `${(100 / c.w).toFixed(2)}% auto`, position: `${px.toFixed(2)}% ${py.toFixed(2)}%` };
};
