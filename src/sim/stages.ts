import type { PickupKind } from './types';

export type Side = 'L' | 'R';

export interface Spawn {
  kind: string;
  side: Side;
  y?: number;
  pal?: number;
  /** Décalage d'apparition en images après le début de la vague. */
  delay?: number;
}

export interface Zone {
  /** Position de caméra (bord gauche) où l'écran se verrouille. */
  at: number;
  waves: Spawn[][];
}

export interface BreakDef {
  x: number;
  y: number;
  kind: 'caisse' | 'tonneau' | 'poubelle' | 'etal';
  drop: PickupKind | null;
}

export interface StageDef {
  id: number;
  key: string;
  name: string;
  place: string;
  intro: string;
  outro: string;
  /** Position maximale de la caméra. */
  length: number;
  zones: Zone[];
  breakables: BreakDef[];
  boss: string;
  bossLine: string;
  hazard?: { kind: 'poutre' | 'foudre'; every: number };
  /** Couleurs de la bande de sol et des néons (rendu procédural). */
  look: { sol: string; sol2: string; neon: string; neon2: string; brume: string; pluie: boolean };
}

const w = (...s: Spawn[]): Spawn[] => s;
const L = (kind: string, delay = 0, y?: number): Spawn => ({ kind, side: 'L', delay, y });
const R = (kind: string, delay = 0, y?: number): Spawn => ({ kind, side: 'R', delay, y });

export const STAGES: StageDef[] = [
  {
    id: 1, key: 'marche', name: 'Le Marché de Minuit', place: 'Quartier Akwa',
    intro: "Le Baron Kalé a volé la Marée, la centrale qui éclaire Néo-Wouri. Ses Masques rackettent le marché de nuit. Ça commence ici.",
    outro: "Ndem s'effondre sur son étal. Avant de s'évanouir, il lâche un nom : le Capitaine Rouille, au port.",
    length: 2600,
    zones: [
      { at: 420, waves: [w(R('voyou'), R('voyou', 40)), w(L('voyou'), R('voyou', 30))] },
      { at: 1100, waves: [w(R('voyou'), R('lanceur', 30), L('voyou', 60)), w(R('coursiere'), L('voyou', 40))] },
      { at: 1800, waves: [w(R('voyou'), R('voyou', 20), L('coursiere', 50)), w(R('costaud'), L('voyou', 60))] },
    ],
    breakables: [
      { x: 300, y: 20, kind: 'etal', drop: 'beignets' }, { x: 760, y: 70, kind: 'caisse', drop: 'barre' },
      { x: 980, y: 30, kind: 'tonneau', drop: 'billets' }, { x: 1500, y: 80, kind: 'caisse', drop: 'brochette' },
      { x: 2100, y: 20, kind: 'etal', drop: 'poisson' }, { x: 2350, y: 90, kind: 'poubelle', drop: 'pave' },
    ],
    boss: 'ndem',
    bossLine: "Personne ne touche à MON marché !",
    look: { sol: '#3a2a26', sol2: '#4a352c', neon: '#ff3d8b', neon2: '#2de2e6', brume: 'rgba(255,140,80,0.10)', pluie: true },
  },
  {
    id: 2, key: 'port', name: 'Les Docks Rouillés', place: 'Port autonome',
    intro: "Les conteneurs du Syndicat débordent de matériel volé à la centrale. Le Capitaine Rouille surveille les quais.",
    outro: "Dans la cabine de Rouille, un billet de métro : ligne 7, direction la tour du Baron. Le dernier train part dans dix minutes.",
    length: 3000,
    zones: [
      { at: 380, waves: [w(R('voyou'), L('voyou', 20), R('lanceur', 40)), w(R('coursiere'), R('coursiere', 30))] },
      { at: 1150, waves: [w(R('costaud'), L('voyou', 40)), w(R('lanceur'), L('lanceur', 30), R('voyou', 60))] },
      { at: 1900, waves: [w(R('masque'), L('voyou', 20)), w(R('coursiere'), L('coursiere', 20), R('voyou', 60))] },
      { at: 2500, waves: [w(R('costaud'), L('masque', 50))] },
    ],
    breakables: [
      { x: 520, y: 30, kind: 'tonneau', drop: 'beignets' }, { x: 900, y: 80, kind: 'caisse', drop: 'batte' },
      { x: 1400, y: 20, kind: 'caisse', drop: 'brochette' }, { x: 1700, y: 90, kind: 'tonneau', drop: 'rage' },
      { x: 2200, y: 40, kind: 'caisse', drop: 'montre' }, { x: 2750, y: 80, kind: 'tonneau', drop: 'poisson' },
    ],
    boss: 'rouille',
    bossLine: "Ici, tout ce qui flotte m'appartient. Même vous.",
    look: { sol: '#2b3236', sol2: '#353e43', neon: '#ffb347', neon2: '#2de2e6', brume: 'rgba(80,180,220,0.10)', pluie: true },
  },
  {
    id: 3, key: 'metro', name: 'La Ligne 7', place: 'Métro aérien',
    intro: "Le train file au-dessus de la ville. Les contrôleuses du Baron vérifient les billets... à coups de matraque électrique.",
    outro: "Le train s'arrête au pied du chantier de la tour Kalé. Les jumelles disparaissent dans la nuit, mais la voie est libre.",
    length: 2800,
    zones: [
      { at: 360, waves: [w(R('coursiere'), L('coursiere', 30)), w(R('voyou'), R('masque', 40))] },
      { at: 1100, waves: [w(R('lanceur'), L('voyou'), R('voyou', 40)), w(R('masque'), L('coursiere', 30))] },
      { at: 1850, waves: [w(R('costaud'), L('costaud', 80)), w(R('masque'), L('masque', 40), R('coursiere', 80))] },
    ],
    breakables: [
      { x: 640, y: 20, kind: 'poubelle', drop: 'beignets' }, { x: 1300, y: 80, kind: 'poubelle', drop: 'barre' },
      { x: 1600, y: 40, kind: 'poubelle', drop: 'brochette' }, { x: 2300, y: 70, kind: 'poubelle', drop: 'poisson' },
    ],
    boss: 'zap',
    bossLine: "Billet, s'il vous plaît. Non ? Amende maximale.",
    look: { sol: '#262a38', sol2: '#2f3446', neon: '#2de2e6', neon2: '#b06bff', brume: 'rgba(120,160,255,0.08)', pluie: false },
  },
  {
    id: 4, key: 'chantier', name: 'Le Chantier Vertigineux', place: 'Tour Kalé, 60e étage',
    intro: "La tour du Baron n'est pas finie, mais ses gardes si. Attention aux poutres qui tombent des grues.",
    outro: "Golo coince sa grue dans les échafaudages. Plus haut, une musique sourde : le club privé du Baron.",
    length: 3100,
    hazard: { kind: 'poutre', every: 300 },
    zones: [
      { at: 400, waves: [w(R('masque'), L('voyou', 20), R('voyou', 50)), w(R('costaud'), L('lanceur', 40))] },
      { at: 1200, waves: [w(R('coursiere'), L('coursiere'), R('masque', 50)), w(R('lanceur'), L('lanceur', 20), R('costaud', 60))] },
      { at: 2000, waves: [w(R('masque'), L('masque', 30), R('voyou', 60)), w(R('costaud'), L('costaud', 60))] },
      { at: 2600, waves: [w(R('coursiere'), L('masque', 30), R('lanceur', 60))] },
    ],
    breakables: [
      { x: 700, y: 30, kind: 'caisse', drop: 'beignets' }, { x: 1000, y: 80, kind: 'caisse', drop: 'batte' },
      { x: 1600, y: 30, kind: 'tonneau', drop: 'brochette' }, { x: 1900, y: 90, kind: 'caisse', drop: 'rage' },
      { x: 2400, y: 40, kind: 'tonneau', drop: 'poisson' }, { x: 2900, y: 80, kind: 'caisse', drop: 'vie' },
    ],
    boss: 'golo',
    bossLine: "Ma grue, mon étage, mes règles. Descendez... par le chemin court.",
    look: { sol: '#3a3430', sol2: '#463e38', neon: '#ff9f1c', neon2: '#ffd166', brume: 'rgba(255,170,90,0.10)', pluie: true },
  },
  {
    id: 5, key: 'club', name: 'Le Club Vortex', place: 'Tour Kalé, 88e étage',
    intro: "Le club où le Syndicat fête ses victoires. Les basses font trembler les murs. DJ Vortex mixe pour le Baron.",
    outro: "Le disque s'arrête net. Derrière la cabine, un ascenseur privé : direction le toit, là où bat le cœur de la Marée.",
    length: 3000,
    zones: [
      { at: 380, waves: [w(R('masque'), L('coursiere', 20), R('voyou', 40)), w(R('lanceur'), L('lanceur', 30), R('masque', 60))] },
      { at: 1150, waves: [w(R('costaud'), L('masque', 30), R('coursiere', 60)), w(R('masque'), L('masque'), R('masque', 50))] },
      { at: 1950, waves: [w(R('coursiere'), L('coursiere'), R('coursiere', 30), L('voyou', 60)), w(R('costaud'), L('costaud', 30), R('lanceur', 80))] },
    ],
    breakables: [
      { x: 600, y: 80, kind: 'tonneau', drop: 'brochette' }, { x: 1000, y: 30, kind: 'caisse', drop: 'barre' },
      { x: 1700, y: 80, kind: 'tonneau', drop: 'poisson' }, { x: 2300, y: 30, kind: 'caisse', drop: 'rage' },
      { x: 2700, y: 70, kind: 'tonneau', drop: 'montre' },
    ],
    boss: 'vortex',
    bossLine: "Vous tombez pile sur le drop.",
    look: { sol: '#221a2e', sol2: '#2c2140', neon: '#ff2fd0', neon2: '#2de2e6', brume: 'rgba(200,80,255,0.12)', pluie: false },
  },
  {
    id: 6, key: 'toit', name: 'Le Cœur de la Marée', place: 'Toit de la tour Kalé',
    intro: "Sous l'orage, le Baron a branché la Marée sur son masque. Toute l'énergie de la ville coule dans ses veines.",
    outro: "Le masque du Baron se fend. La Marée se libère et, quartier après quartier, Néo-Wouri se rallume. La pluie, enfin, sent le matin.",
    length: 2600,
    hazard: { kind: 'foudre', every: 260 },
    zones: [
      { at: 400, waves: [w(R('masque'), L('masque', 20), R('costaud', 60)), w(R('coursiere'), L('lanceur', 20), R('masque', 50))] },
      { at: 1200, waves: [w(R('costaud'), L('costaud', 30), R('masque', 60)), w(R('masque'), L('masque'), R('coursiere', 40), L('coursiere', 60))] },
      { at: 1900, waves: [w(R('masque'), L('masque', 20), R('lanceur', 40), L('costaud', 70))] },
    ],
    breakables: [
      { x: 700, y: 30, kind: 'tonneau', drop: 'poisson' }, { x: 1050, y: 80, kind: 'caisse', drop: 'batte' },
      { x: 1600, y: 40, kind: 'tonneau', drop: 'rage' }, { x: 2200, y: 80, kind: 'caisse', drop: 'poisson' },
    ],
    boss: 'kale',
    bossLine: "La ville m'a toujours ignoré. Ce soir, elle ne voit plus que moi.",
    look: { sol: '#1c2a30', sol2: '#24363d', neon: '#ff3355', neon2: '#2de2e6', brume: 'rgba(60,220,230,0.10)', pluie: true },
  },
];

/** Vagues sans fin du mode Survie. */
export const SURVIVAL_POOL = ['voyou', 'voyou', 'coursiere', 'lanceur', 'costaud', 'masque'];

export const stageById = (id: number): StageDef => {
  const s = STAGES.find((st) => st.id === id);
  if (!s) throw new Error(`Niveau inconnu : ${id}`);
  return s;
};
