import type { MoveDef } from './types';

/** Un coup d'IA : le coup, la distance idéale et le poids de choix. */
export interface AiMove {
  move: MoveDef;
  range: [number, number];
  weight: number;
  cooldown: number;
  /** Phase minimale du boss pour débloquer le coup. */
  phase?: number;
}

export interface EnemyDef {
  kind: string;
  name: string;
  hp: number;
  speed: number;
  scale: number;
  weight: number;
  score: number;
  /** Agressivité : délai moyen (images) entre deux décisions offensives. */
  patience: number;
  moves: AiMove[];
  /** Coups encaissés avant de chanceler (armure). 0 = aucun. */
  armor: number;
  keepAway?: number;
  boss?: boolean;
  title?: string;
  /** Ennemis invoqués aux seuils de vie (bosses). */
  summons?: { at: number; kinds: string[] }[];
  palettes: number;
  canBeGrabbed: boolean;
}

const mv = (d: MoveDef): MoveDef => d;

const PUNCH = mv({ id: 'eJab', pose: 'jab', startup: 9, active: 3, recovery: 16, damage: 6, reach: [6, 40], zr: [34, 72], knock: 'stagger', kb: 1, hitstop: 5, stun: 18, sfx: 'coup' });
const PUNCH2 = mv({ id: 'eCro', pose: 'crochet', startup: 11, active: 3, recovery: 22, damage: 9, reach: [6, 42], zr: [34, 76], knock: 'down', kb: 3, launch: 3, hitstop: 6, sfx: 'coupLourd' });
const KNIFE = mv({ id: 'eLame', pose: 'direct', startup: 8, active: 4, recovery: 18, damage: 8, reach: [10, 50], zr: [30, 72], knock: 'stagger', kb: 1.4, hitstop: 5, stun: 18, lunge: 3.4, sfx: 'lame' });
const SLIDE = mv({ id: 'eGlisse', pose: 'glissade', startup: 10, active: 12, recovery: 18, damage: 8, reach: [0, 46], zr: [0, 36], knock: 'down', kb: 3, launch: 3, hitstop: 6, lunge: 4.2, sfx: 'coup' });
const CHARGE = mv({ id: 'eCharge', pose: 'epaule', startup: 16, active: 22, recovery: 22, damage: 14, reach: [0, 50], zr: [10, 90], knock: 'down', kb: 5, launch: 3, hitstop: 8, lunge: 4.4, armor: true, sfx: 'lourd' });
const SLAM = mv({ id: 'eMarteau', pose: 'abattu', startup: 18, active: 4, recovery: 24, damage: 15, reach: [6, 54], zr: [0, 90], knock: 'down', kb: 3.5, launch: 3, hitstop: 9, armor: true, sfx: 'lourd' });
const BOTTLE = mv({ id: 'eBouteille', pose: 'lancer', startup: 16, active: 2, recovery: 22, damage: 0, reach: [0, 0], zr: [0, 0], knock: 'stagger', kb: 0, sfx: 'lancer', projectile: { kind: 'bouteille', speed: 4.6, damage: 9, knock: 'down', life: 120, arc: true } });
const KICK = mv({ id: 'eCoupPied', pose: 'circulaire', startup: 12, active: 4, recovery: 20, damage: 10, reach: [4, 52], zr: [24, 82], knock: 'down', kb: 3.6, launch: 3, hitstop: 7, sfx: 'lourd' });
const COUNTER = mv({ id: 'eContre', pose: 'direct', startup: 5, active: 4, recovery: 16, damage: 9, reach: [6, 46], zr: [24, 80], knock: 'down', kb: 3, launch: 3, hitstop: 7, sfx: 'coupLourd', armor: true });

export const ENEMIES: Record<string, EnemyDef> = {
  voyou: {
    kind: 'voyou', name: 'Voyou', hp: 34, speed: 1.25, scale: 1, weight: 1, score: 100, patience: 70, armor: 0, palettes: 3, canBeGrabbed: true,
    moves: [
      { move: PUNCH, range: [0, 40], weight: 3, cooldown: 30 },
      { move: PUNCH2, range: [0, 40], weight: 1, cooldown: 80 },
    ],
  },
  coursiere: {
    kind: 'coursiere', name: 'Coursière', hp: 30, speed: 1.9, scale: 0.95, weight: 0.85, score: 150, patience: 55, armor: 0, palettes: 2, canBeGrabbed: true, keepAway: 70,
    moves: [
      { move: KNIFE, range: [20, 56], weight: 3, cooldown: 50 },
      { move: SLIDE, range: [24, 80], weight: 1, cooldown: 120 },
    ],
  },
  costaud: {
    kind: 'costaud', name: 'Costaud', hp: 95, speed: 0.95, scale: 1.3, weight: 2.2, score: 300, patience: 80, armor: 2, palettes: 2, canBeGrabbed: false,
    moves: [
      { move: SLAM, range: [0, 50], weight: 2, cooldown: 70 },
      { move: CHARGE, range: [70, 200], weight: 2, cooldown: 160 },
    ],
  },
  lanceur: {
    kind: 'lanceur', name: 'Lanceur', hp: 30, speed: 1.3, scale: 0.98, weight: 1, score: 150, patience: 70, armor: 0, palettes: 2, canBeGrabbed: true, keepAway: 170,
    moves: [
      { move: BOTTLE, range: [90, 280], weight: 3, cooldown: 90 },
      { move: PUNCH, range: [0, 40], weight: 1, cooldown: 40 },
    ],
  },
  masque: {
    kind: 'masque', name: 'Masque', hp: 62, speed: 1.55, scale: 1.04, weight: 1.1, score: 250, patience: 45, armor: 1, palettes: 2, canBeGrabbed: true,
    moves: [
      { move: KICK, range: [10, 54], weight: 2, cooldown: 60 },
      { move: COUNTER, range: [0, 46], weight: 2, cooldown: 50 },
      { move: SLIDE, range: [30, 90], weight: 1, cooldown: 140 },
    ],
  },
};

// ——— Bosses ———
const CLEAVER = mv({ id: 'bCouperet', pose: 'abattu', startup: 14, active: 5, recovery: 20, damage: 14, reach: [6, 62], zr: [10, 100], knock: 'down', kb: 4, launch: 3, hitstop: 9, armor: true, sfx: 'lame' });
const CLEAVER3 = mv({ id: 'bTornade', pose: 'tourbillon', startup: 16, active: 30, recovery: 26, damage: 8, reach: [-56, 56], zr: [10, 90], knock: 'down', kb: 3.5, launch: 3, hitstop: 5, around: true, multi: 10, armor: true, lunge: 1.6, sfx: 'lame' });
const HOOK = mv({ id: 'bCrochet', pose: 'crochet', startup: 12, active: 5, recovery: 18, damage: 12, reach: [6, 70], zr: [24, 90], knock: 'down', kb: 4.5, launch: 3, hitstop: 8, armor: true, sfx: 'metal' });
const ANCHOR = mv({ id: 'bAncre', pose: 'seisme', startup: 22, active: 6, recovery: 28, damage: 16, reach: [-80, 80], zr: [-6, 50], depth: 34, knock: 'launch', kb: 4, launch: 6, hitstop: 10, around: true, armor: true, sfx: 'seisme' });
const BATON = mv({ id: 'bZap', pose: 'direct', startup: 7, active: 4, recovery: 14, damage: 9, reach: [8, 54], zr: [24, 80], knock: 'stagger', kb: 1.6, hitstop: 6, stun: 20, lunge: 2.4, sfx: 'zap' });
const ZAPDASH = mv({ id: 'bZapRuee', pose: 'genouVolant', startup: 12, active: 16, recovery: 20, damage: 12, reach: [0, 50], zr: [10, 84], knock: 'down', kb: 4.5, launch: 4, hitstop: 7, lunge: 6, sfx: 'zap' });
const ZAPBALL = mv({ id: 'bZapBoule', pose: 'lancer', startup: 18, active: 2, recovery: 18, damage: 0, reach: [0, 0], zr: [0, 0], knock: 'down', kb: 0, sfx: 'zap', projectile: { kind: 'eclair', speed: 5.2, damage: 11, knock: 'down', life: 110 } });
const GIRDER = mv({ id: 'bPoutre', pose: 'arme', startup: 22, active: 6, recovery: 26, damage: 20, reach: [6, 92], zr: [0, 100], knock: 'launch', kb: 5.5, launch: 6, hitstop: 11, armor: true, sfx: 'metal' });
const POUND = mv({ id: 'bPilon', pose: 'seisme', startup: 24, active: 8, recovery: 30, damage: 15, reach: [-110, 110], zr: [-6, 30], depth: 50, knock: 'launch', kb: 3.5, launch: 6, hitstop: 10, around: true, armor: true, sfx: 'seisme' });
const DANCE = mv({ id: 'bDanse', pose: 'circulaire', startup: 9, active: 5, recovery: 14, damage: 11, reach: [4, 60], zr: [20, 90], knock: 'down', kb: 4, launch: 4, hitstop: 7, lunge: 2, sfx: 'lourd' });
const WAVE = mv({ id: 'bOnde', pose: 'lancer', startup: 16, active: 2, recovery: 16, damage: 0, reach: [0, 0], zr: [0, 0], knock: 'down', kb: 0, sfx: 'onde', projectile: { kind: 'onde', speed: 4.4, damage: 12, knock: 'down', life: 150 } });
const SPIN = mv({ id: 'bVrille', pose: 'tourbillon', startup: 12, active: 26, recovery: 20, damage: 7, reach: [-52, 52], zr: [10, 90], knock: 'down', kb: 3.5, launch: 3, hitstop: 4, around: true, multi: 8, lunge: 3, sfx: 'special' });
const SABRE = mv({ id: 'bSabre', pose: 'revers', startup: 10, active: 5, recovery: 16, damage: 14, reach: [8, 72], zr: [20, 96], knock: 'down', kb: 4.4, launch: 3, hitstop: 8, armor: true, sfx: 'lame' });
const SABRE2 = mv({ id: 'bEstoc', pose: 'fleche', startup: 14, active: 14, recovery: 22, damage: 16, reach: [6, 86], zr: [20, 90], knock: 'launch', kb: 5, launch: 5, hitstop: 9, lunge: 6.5, armor: true, sfx: 'lame' });
const TIDE = mv({ id: 'bMaree', pose: 'rage', startup: 30, active: 10, recovery: 34, damage: 18, reach: [-170, 170], zr: [-6, 40], depth: 70, knock: 'launch', kb: 4, launch: 7, hitstop: 12, around: true, armor: true, sfx: 'rage' });
const ORB = mv({ id: 'bOrbe', pose: 'lancer', startup: 14, active: 2, recovery: 14, damage: 0, reach: [0, 0], zr: [0, 0], knock: 'down', kb: 0, sfx: 'onde', projectile: { kind: 'onde', speed: 5.4, damage: 13, knock: 'down', life: 140 } });

export const BOSSES: Record<string, EnemyDef> = {
  ndem: {
    kind: 'ndem', name: 'Ndem', title: 'Le Boucher du marché', boss: true, hp: 260, speed: 1.2, scale: 1.34, weight: 2.4, score: 5000, patience: 50, armor: 3, palettes: 1, canBeGrabbed: false,
    moves: [
      { move: CLEAVER, range: [0, 60], weight: 3, cooldown: 50 },
      { move: CHARGE, range: [80, 260], weight: 2, cooldown: 140 },
      { move: CLEAVER3, range: [0, 70], weight: 2, cooldown: 200, phase: 1 },
    ],
    summons: [{ at: 0.5, kinds: ['voyou', 'voyou'] }],
  },
  rouille: {
    kind: 'rouille', name: 'Capitaine Rouille', title: 'Maître du port', boss: true, hp: 300, speed: 1.15, scale: 1.3, weight: 2.4, score: 6000, patience: 46, armor: 3, palettes: 1, canBeGrabbed: false,
    moves: [
      { move: HOOK, range: [0, 70], weight: 3, cooldown: 50 },
      { move: ANCHOR, range: [0, 80], weight: 2, cooldown: 170 },
      { move: CHARGE, range: [90, 260], weight: 1, cooldown: 160, phase: 1 },
    ],
    summons: [{ at: 0.66, kinds: ['lanceur', 'voyou'] }, { at: 0.33, kinds: ['costaud'] }],
  },
  zap: {
    kind: 'zap', name: 'Les Jumelles Zap', title: 'Contrôleuses du métro', boss: true, hp: 170, speed: 2.0, scale: 1, weight: 1, score: 3500, patience: 38, armor: 1, palettes: 2, canBeGrabbed: true, keepAway: 60,
    moves: [
      { move: BATON, range: [10, 56], weight: 3, cooldown: 36 },
      { move: ZAPDASH, range: [50, 180], weight: 2, cooldown: 120 },
      { move: ZAPBALL, range: [120, 320], weight: 2, cooldown: 130, phase: 1 },
    ],
  },
  golo: {
    kind: 'golo', name: 'Golo', title: 'Le Grutier', boss: true, hp: 380, speed: 0.95, scale: 1.55, weight: 3.2, score: 7000, patience: 52, armor: 4, palettes: 1, canBeGrabbed: false,
    moves: [
      { move: GIRDER, range: [0, 92], weight: 3, cooldown: 60 },
      { move: POUND, range: [0, 120], weight: 2, cooldown: 180 },
      { move: CHARGE, range: [100, 280], weight: 1, cooldown: 200, phase: 1 },
    ],
    summons: [{ at: 0.5, kinds: ['masque', 'coursiere'] }],
  },
  vortex: {
    kind: 'vortex', name: 'DJ Vortex', title: 'Prince des basses', boss: true, hp: 320, speed: 2.1, scale: 1.08, weight: 1.2, score: 8000, patience: 36, armor: 2, palettes: 1, canBeGrabbed: true, keepAway: 90,
    moves: [
      { move: DANCE, range: [0, 60], weight: 3, cooldown: 40 },
      { move: WAVE, range: [100, 320], weight: 2, cooldown: 110 },
      { move: SPIN, range: [0, 90], weight: 2, cooldown: 160, phase: 1 },
    ],
    summons: [{ at: 0.5, kinds: ['masque', 'masque'] }],
  },
  kale: {
    kind: 'kale', name: 'Baron Kalé', title: 'Le voleur de marée', boss: true, hp: 520, speed: 1.6, scale: 1.2, weight: 2, score: 15000, patience: 34, armor: 3, palettes: 1, canBeGrabbed: false,
    moves: [
      { move: SABRE, range: [0, 72], weight: 3, cooldown: 40 },
      { move: SABRE2, range: [60, 220], weight: 2, cooldown: 120 },
      { move: ORB, range: [120, 340], weight: 1, cooldown: 140 },
      { move: TIDE, range: [0, 170], weight: 2, cooldown: 260, phase: 1 },
    ],
    summons: [{ at: 0.7, kinds: ['masque', 'lanceur'] }, { at: 0.35, kinds: ['masque', 'costaud'] }],
  },
};

export const enemyDef = (kind: string): EnemyDef => {
  const d = ENEMIES[kind] ?? BOSSES[kind];
  if (!d) throw new Error(`Ennemi inconnu : ${kind}`);
  return d;
};
