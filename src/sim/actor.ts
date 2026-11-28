import { DEPTH, GRAVITY } from './constants';
import { HEROES, RAGE_MAX } from './heroes';
import { enemyDef } from './enemies';
import type { Actor, ActorState, HeroId, MoveDef, Team } from './types';

let nextId = 1;
export const resetIds = (): void => {
  nextId = 1;
};
export const newId = (): number => nextId++;

const base = (team: Team, kind: string, name: string, x: number, y: number): Actor => ({
  id: newId(), team, kind, name, x, y, z: 0, vx: 0, vy: 0, vz: 0, facing: 1, hp: 1, maxHp: 1,
  state: 'idle', t: 0, move: null, moveT: 0, hitIds: [], lastHitAt: -999, chain: 0, chainOk: false,
  stun: 0, invuln: 0, hitstop: 0, flash: 0, grabId: 0, grabT: 0, grabHits: 0, weapon: null, weaponUses: 0,
  scale: 1, speed: 1, weight: 1, ai: null, boss: false, player: -1, rage: 0, combo: 0, comboT: 0, score: 0,
  lives: 0, pushT: 0, armorHits: 0, downs: 0, phase: 0, walkCycle: 0, runDir: 0, tapDir: 0, tapT: 0, prevMx: 0, pal: 0,
  pressT: 0, respawn: 0, tag: '',
});

export const createHero = (id: HeroId, player: number, x: number, y: number, lives: number): Actor => {
  const d = HEROES[id];
  const a = base('hero', id, d.name, x, y);
  a.hp = a.maxHp = d.hp;
  a.speed = d.speed;
  a.scale = d.scale;
  a.weight = d.weight;
  a.player = player;
  a.lives = lives;
  a.invuln = 90;
  a.pal = player;
  return a;
};

export const createEnemy = (kind: string, x: number, y: number, hpMul: number, pal: number): Actor => {
  const d = enemyDef(kind);
  const a = base('enemy', kind, d.name, x, y);
  a.hp = a.maxHp = Math.round(d.hp * hpMul);
  a.speed = d.speed;
  a.scale = d.scale;
  a.weight = d.weight;
  a.boss = !!d.boss;
  a.pal = pal % Math.max(1, d.palettes);
  a.ai = { cooldown: 40, think: 0, tx: x, ty: y, mode: 'approach', moveCd: {}, aggro: 0 };
  return a;
};

export const setState = (a: Actor, s: ActorState): void => {
  a.state = s;
  a.t = 0;
  if (s !== 'attack') {
    a.move = null;
    a.moveT = 0;
  }
};

export const startMove = (a: Actor, m: MoveDef): void => {
  a.state = 'attack';
  a.t = 0;
  a.move = m;
  a.moveT = 0;
  a.hitIds = [];
  if (m.hop) a.vz = m.hop;
};

export const grounded = (a: Actor): boolean => a.z <= 0 && a.vz <= 0;

export const isVulnerable = (a: Actor): boolean =>
  a.hp > 0 && a.invuln <= 0 && a.state !== 'down' && a.state !== 'dead' && a.state !== 'getup' && a.state !== 'thrown' && a.state !== 'grabbed' &&
  !(a.state === 'attack' && a.move?.invuln && a.moveT < a.move.startup + a.move.active);

export const isActive = (a: Actor): boolean => a.state !== 'dead' && !(a.team === 'hero' && a.respawn > 0);

/** Physique commune : gravité, frottements, bornes de profondeur. */
export const physics = (a: Actor): boolean => {
  let landed = false;
  if (a.z > 0 || a.vz !== 0) {
    a.vz -= GRAVITY;
    a.z += a.vz;
    if (a.z <= 0) {
      a.z = 0;
      landed = a.vz < 0;
      a.vz = 0;
    }
  }
  a.x += a.vx;
  a.y += a.vy;
  if (a.y < 0) a.y = 0;
  if (a.y > DEPTH) a.y = DEPTH;
  return landed;
};

export const addRage = (a: Actor, v: number): void => {
  if (a.team !== 'hero') return;
  a.rage = Math.min(RAGE_MAX, a.rage + v);
};

export const moveTotal = (m: MoveDef): number => m.startup + m.active + m.recovery;
export const inActive = (a: Actor): boolean =>
  !!a.move && a.moveT >= a.move.startup && a.moveT < a.move.startup + a.move.active;
