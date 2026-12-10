/**
 * Reflets dans le bitume mouillé : sur les niveaux sous la pluie (et le club, le métro au sol lustré),
 * chaque combattant se reflète, renversé et écrasé, sous ses pieds ; le reflet pâlit quand il saute
 * et ondule doucement comme une flaque. Fonctions pures, testées ; renderer.ts les applique.
 */

/** Le sol renvoie-t-il les reflets ? */
export const solMouille = (key: string, pluie: boolean): boolean => pluie || key === 'club' || key === 'metro';

/** Opacité d'un reflet au sol. */
export const REFLET_ALPHA = 0.42;
/** Écrasement vertical du reflet (la flaque est vue en biais). */
export const REFLET_ECRASE = 0.62;
/** Hauteur de saut (px) à partir de laquelle le reflet a disparu. */
export const REFLET_HAUTEUR = 150;

/**
 * Reflet d'un combattant à la hauteur `z` au-dessus du sol : opacité qui baisse avec le saut,
 * écrasement, et décalage vers le bas (le reflet s'éloigne des pieds autant que le corps s'élève).
 * `null` quand il ne se voit plus.
 */
export const reflet = (z: number): { alpha: number; ecrase: number; dy: number } | null => {
  const h = Math.max(0, z);
  const alpha = REFLET_ALPHA * (1 - h / REFLET_HAUTEUR);
  if (alpha <= 0.02) return null;
  return { alpha, ecrase: REFLET_ECRASE, dy: h * REFLET_ECRASE };
};

/** Ondulation de la flaque : léger cisaillement horizontal qui va et vient (sans unité, |k| ≤ 0,06). */
export const ondulation = (time: number, x: number): number => Math.sin(time * 0.09 + x * 0.031) * 0.06;
