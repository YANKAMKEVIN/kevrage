import type { HeroId, MoveDef } from './types';

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  bio: string;
  hp: number;
  speed: number;
  scale: number;
  weight: number;
  stats: { force: number; vitesse: number; portee: number };
  combo: MoveDef[];
  jumpAtk: MoveDef;
  dashAtk: MoveDef;
  spNeutral: MoveDef;
  spForward: MoveDef;
  rage: MoveDef;
  throwDmg: number;
}

const m = (d: MoveDef): MoveDef => d;

export const GRAB_KNEE: MoveDef = m({
  id: 'genou', pose: 'genou', startup: 5, active: 3, recovery: 9, damage: 6, reach: [0, 30], zr: [10, 60],
  knock: 'stagger', kb: 0, hitstop: 5, stun: 20, sfx: 'coup', rageGain: 4,
});

export const THROW: MoveDef = m({
  id: 'projection', pose: 'projection', startup: 8, active: 4, recovery: 16, damage: 0, reach: [0, 0], zr: [0, 0],
  knock: 'down', kb: 0, sfx: 'lancer',
});

export const WEAPON_MOVES: Record<'barre' | 'batte' | 'pave', MoveDef> = {
  barre: m({
    id: 'barre', pose: 'arme', startup: 7, active: 4, recovery: 12, damage: 16, reach: [8, 62], zr: [8, 74],
    knock: 'down', kb: 3.2, launch: 3, hitstop: 7, sfx: 'metal', rageGain: 6,
  }),
  batte: m({
    id: 'batte', pose: 'arme', startup: 8, active: 4, recovery: 14, damage: 20, reach: [8, 58], zr: [8, 74],
    knock: 'launch', kb: 4.2, launch: 5, hitstop: 8, sfx: 'bois', rageGain: 6,
  }),
  pave: m({
    id: 'pave', pose: 'lancer', startup: 9, active: 2, recovery: 12, damage: 0, reach: [0, 0], zr: [0, 0],
    knock: 'down', kb: 0, sfx: 'lancer',
    projectile: { kind: 'pave', speed: 7.5, damage: 18, knock: 'down', life: 70 },
  }),
};

export const HEROES: Record<HeroId, HeroDef> = {
  ayo: {
    id: 'ayo',
    name: 'Ayo',
    title: 'La Tornade',
    bio: "Coursière à moto le jour, reine des tournois de rue la nuit. Ses jambes vont plus vite que les rumeurs.",
    hp: 100, speed: 2.35, scale: 1, weight: 1,
    stats: { force: 3, vitesse: 5, portee: 3 },
    combo: [
      m({ id: 'a1', pose: 'jab', startup: 3, active: 3, recovery: 7, damage: 5, reach: [6, 40], zr: [34, 70], knock: 'stagger', kb: 0.6, hitstop: 4, stun: 16, sfx: 'coup', rageGain: 3 }),
      m({ id: 'a2', pose: 'direct', startup: 3, active: 3, recovery: 8, damage: 6, reach: [6, 42], zr: [34, 72], knock: 'stagger', kb: 0.8, hitstop: 4, stun: 18, sfx: 'coup', rageGain: 3 }),
      m({ id: 'a3', pose: 'balayette', startup: 4, active: 3, recovery: 9, damage: 7, reach: [6, 48], zr: [0, 40], knock: 'stagger', kb: 1, hitstop: 5, stun: 20, sfx: 'coup', rageGain: 4, lunge: 1.2 }),
      m({ id: 'a4', pose: 'circulaire', startup: 6, active: 4, recovery: 16, damage: 12, reach: [4, 56], zr: [24, 82], knock: 'down', kb: 4.4, launch: 4, hitstop: 9, sfx: 'lourd', rageGain: 6, lunge: 1.6 }),
    ],
    jumpAtk: m({ id: 'aJ', pose: 'sautPied', startup: 3, active: 14, recovery: 4, damage: 12, reach: [4, 46], zr: [-10, 56], knock: 'down', kb: 3.6, launch: 3, hitstop: 7, sfx: 'lourd', rageGain: 5 }),
    dashAtk: m({ id: 'aD', pose: 'glissade', startup: 4, active: 12, recovery: 12, damage: 11, reach: [0, 50], zr: [0, 40], knock: 'down', kb: 3.6, launch: 4, hitstop: 7, sfx: 'lourd', lunge: 5, rageGain: 5 }),
    spNeutral: m({ id: 'aS', pose: 'tourbillon', startup: 3, active: 22, recovery: 10, damage: 9, reach: [-48, 48], zr: [10, 80], knock: 'down', kb: 4, launch: 4, hitstop: 6, around: true, multi: 11, invuln: true, sfx: 'special', hpCost: 6 }),
    spForward: m({ id: 'aF', pose: 'genouVolant', startup: 5, active: 16, recovery: 14, damage: 16, reach: [0, 46], zr: [14, 80], knock: 'launch', kb: 5, launch: 6, hitstop: 9, lunge: 6.2, hop: 4, invuln: true, sfx: 'special', hpCost: 7 }),
    rage: m({ id: 'aR', pose: 'rage', startup: 14, active: 40, recovery: 18, damage: 7, reach: [-120, 120], zr: [-10, 120], depth: 60, knock: 'launch', kb: 4.5, launch: 6, hitstop: 4, around: true, multi: 8, invuln: true, sfx: 'rage' }),
    throwDmg: 16,
  },
  bassek: {
    id: 'bassek',
    name: 'Bassek',
    title: 'Le Mur',
    bio: "Ancien docker, cent trente kilos de bonne humeur. Il ne court pas après les ennuis : il les attend, bras croisés.",
    hp: 130, speed: 1.75, scale: 1.16, weight: 1.6,
    stats: { force: 5, vitesse: 2, portee: 3 },
    combo: [
      m({ id: 'b1', pose: 'jab', startup: 4, active: 3, recovery: 9, damage: 8, reach: [6, 44], zr: [34, 78], knock: 'stagger', kb: 0.9, hitstop: 5, stun: 18, sfx: 'coupLourd', rageGain: 4 }),
      m({ id: 'b2', pose: 'crochet', startup: 5, active: 3, recovery: 10, damage: 9, reach: [6, 44], zr: [34, 78], knock: 'stagger', kb: 1, hitstop: 6, stun: 20, sfx: 'coupLourd', rageGain: 4 }),
      m({ id: 'b3', pose: 'uppercut', startup: 6, active: 4, recovery: 18, damage: 16, reach: [4, 46], zr: [20, 96], knock: 'launch', kb: 2.6, launch: 7.5, hitstop: 10, sfx: 'lourd', rageGain: 7 }),
    ],
    jumpAtk: m({ id: 'bJ', pose: 'plongeon', startup: 4, active: 16, recovery: 6, damage: 16, reach: [-6, 46], zr: [-10, 50], knock: 'down', kb: 3.2, launch: 3, hitstop: 9, sfx: 'lourd', rageGain: 6 }),
    dashAtk: m({ id: 'bD', pose: 'epaule', startup: 5, active: 14, recovery: 14, damage: 14, reach: [0, 46], zr: [10, 84], knock: 'down', kb: 5, launch: 3, hitstop: 8, lunge: 4.5, armor: true, sfx: 'lourd', rageGain: 6 }),
    spNeutral: m({ id: 'bS', pose: 'seisme', startup: 8, active: 6, recovery: 16, damage: 18, reach: [-62, 62], zr: [-4, 60], depth: 26, knock: 'launch', kb: 4, launch: 6, hitstop: 10, around: true, invuln: true, sfx: 'seisme', hpCost: 8 }),
    spForward: m({ id: 'bF', pose: 'epaule', startup: 6, active: 22, recovery: 16, damage: 18, reach: [0, 52], zr: [6, 90], knock: 'down', kb: 6, launch: 4, hitstop: 9, lunge: 5.4, armor: true, invuln: true, multi: 30, sfx: 'special', hpCost: 8 }),
    rage: m({ id: 'bR', pose: 'rage', startup: 18, active: 30, recovery: 20, damage: 12, reach: [-150, 150], zr: [-10, 70], depth: 70, knock: 'launch', kb: 5, launch: 7, hitstop: 6, around: true, multi: 10, invuln: true, sfx: 'rage' }),
    throwDmg: 24,
  },
  lina: {
    id: 'lina',
    name: 'Lina',
    title: 'Le Fil',
    bio: "Acrobate de cirque et virtuose du bâton. Elle a vu le Baron voler la marée : elle compte bien la lui reprendre.",
    hp: 95, speed: 2.1, scale: 0.98, weight: 0.9,
    stats: { force: 3, vitesse: 4, portee: 5 },
    combo: [
      m({ id: 'l1', pose: 'estoc', startup: 4, active: 3, recovery: 8, damage: 5, reach: [10, 62], zr: [30, 70], knock: 'stagger', kb: 0.8, hitstop: 4, stun: 16, sfx: 'baton', rageGain: 3 }),
      m({ id: 'l2', pose: 'revers', startup: 4, active: 3, recovery: 8, damage: 6, reach: [10, 62], zr: [30, 78], knock: 'stagger', kb: 0.9, hitstop: 4, stun: 18, sfx: 'baton', rageGain: 3 }),
      m({ id: 'l3', pose: 'fauche', startup: 5, active: 4, recovery: 9, damage: 7, reach: [8, 66], zr: [0, 36], knock: 'stagger', kb: 1, hitstop: 5, stun: 20, sfx: 'baton', rageGain: 4 }),
      m({ id: 'l4', pose: 'abattu', startup: 7, active: 4, recovery: 16, damage: 13, reach: [8, 70], zr: [10, 96], knock: 'down', kb: 4.2, launch: 4, hitstop: 9, sfx: 'lourd', rageGain: 6 }),
    ],
    jumpAtk: m({ id: 'lJ', pose: 'sautBaton', startup: 4, active: 12, recovery: 5, damage: 12, reach: [4, 62], zr: [-16, 50], knock: 'down', kb: 3.4, launch: 3, hitstop: 7, sfx: 'baton', rageGain: 5 }),
    dashAtk: m({ id: 'lD', pose: 'estoc', startup: 4, active: 10, recovery: 12, damage: 11, reach: [8, 74], zr: [20, 76], knock: 'down', kb: 4, launch: 3, hitstop: 7, lunge: 4.6, sfx: 'baton', rageGain: 5 }),
    spNeutral: m({ id: 'lS', pose: 'moulinet', startup: 3, active: 24, recovery: 10, damage: 6, reach: [-66, 66], zr: [6, 92], knock: 'down', kb: 3.6, launch: 4, hitstop: 4, around: true, multi: 6, invuln: true, sfx: 'special', hpCost: 6 }),
    spForward: m({ id: 'lF', pose: 'fleche', startup: 6, active: 14, recovery: 14, damage: 15, reach: [6, 92], zr: [16, 84], knock: 'launch', kb: 5.5, launch: 5, hitstop: 9, lunge: 5.8, invuln: true, multi: 7, sfx: 'special', hpCost: 7 }),
    rage: m({ id: 'lR', pose: 'rage', startup: 12, active: 44, recovery: 16, damage: 6, reach: [-130, 130], zr: [-10, 120], depth: 60, knock: 'launch', kb: 4, launch: 6, hitstop: 3, around: true, multi: 6, invuln: true, sfx: 'rage' }),
    throwDmg: 18,
  },
};

export const HERO_IDS: HeroId[] = ['ayo', 'bassek', 'lina'];
export const RAGE_MAX = 100;
