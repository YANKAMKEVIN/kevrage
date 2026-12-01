/**
 * Premier geste guidé (module pur, sans DOM) : au tout premier niveau, une main fantôme montre
 * d'abord le joystick (« avance »), puis, quand un adversaire arrive à portée, le bouton FRAPPE.
 * Le guidage s'arrête au premier coup donné à portée et ne revient plus (drapeau de sauvegarde).
 */
import { HERO_START_X } from '../sim/game';
import type { Actor } from '../sim/types';

export type GuideStep = 'avancer' | 'frapper' | null;

/** Ce que le guide lit de la partie (une partie réelle convient telle quelle). */
export interface GuideView {
  readonly survival: boolean;
  readonly phase: string;
  readonly heroes: readonly Actor[];
  readonly actors: readonly Actor[];
}

/** Distance (px logiques) à partir de laquelle on montre le bouton FRAPPE. */
export const REACH_X = 130;
export const REACH_Y = 40;
/** Pas de côté toléré avant de considérer que le joueur a déjà avancé. */
export const MOVED_PX = 16;

/** Un adversaire vivant est-il assez près du joueur 1 pour être frappé bientôt ? (sans allocation) */
export function enemyNear(g: GuideView): boolean {
  const h = g.heroes[0];
  if (!h) return false;
  for (const a of g.actors) {
    if (a.team !== 'enemy' || a.state === 'dead' || a.state === 'enter') continue;
    if (Math.abs(a.x - h.x) < REACH_X && Math.abs(a.y - h.y) < REACH_Y) return true;
  }
  return false;
}

/** Quoi désigner maintenant ? `null` : rien (guidage fini, autre mode, ou on attend l'adversaire). */
export function guideStep(g: GuideView, done: boolean): GuideStep {
  if (done || g.survival) return null;
  if (g.phase !== 'intro' && g.phase !== 'play') return null;
  const h = g.heroes[0];
  if (!h || h.lives <= 0) return null;
  if (g.phase === 'play' && enemyNear(g)) return 'frapper';
  return h.x - HERO_START_X < MOVED_PX ? 'avancer' : null;
}

/** Le premier geste est fait quand le joueur frappe alors que la main montre FRAPPE. */
export const guideCompleted = (step: GuideStep, attack: boolean): boolean => step === 'frapper' && attack;

/** Consigne écrite sous la main, au doigt ou au clavier. */
export function guideLabel(step: GuideStep, touch: boolean): string {
  if (step === 'avancer') return touch ? 'Glisse vers la droite pour avancer' : 'D ou → pour avancer';
  if (step === 'frapper') return touch ? 'Touche FRAPPE pour cogner' : 'J ou X pour frapper';
  return '';
}

/** Main fantôme (index pointé vers le haut), dessinée dans une boîte de 64 × 64. Bout du doigt : (29, 7). */
export const HAND_PATH =
  'M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z';
export const HAND_TIP = { x: 29, y: 7 } as const;
