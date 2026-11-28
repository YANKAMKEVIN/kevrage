import { DEPTH_TOL } from './constants';
import { addRage, isVulnerable, setState } from './actor';
import { enemyDef } from './enemies';
import type { Actor, Knock, MoveDef } from './types';

export const HURT_W = 14;
export const HURT_H = 80;

export interface HitShape {
  x: number;
  y: number;
  z: number;
  facing: number;
  scale: number;
  reach: [number, number];
  zr: [number, number];
  depth: number;
  around: boolean;
}

export const shapeOf = (a: Actor, m: MoveDef): HitShape => ({
  x: a.x, y: a.y, z: a.z, facing: a.facing, scale: a.scale,
  reach: m.reach, zr: m.zr, depth: m.depth ?? DEPTH_TOL, around: !!m.around,
});

/** Test géométrique : la zone de frappe touche-t-elle la zone vulnérable de la cible ? */
export const overlaps = (s: HitShape, tx: number, ty: number, tz: number, tScale: number, tw = HURT_W, th = HURT_H): boolean => {
  if (Math.abs(s.y - ty) > s.depth) return false;
  const hw = tw * tScale;
  const r0 = s.reach[0] * s.scale;
  const r1 = s.reach[1] * s.scale;
  if (s.around) {
    if (Math.abs(tx - s.x) - hw > Math.max(Math.abs(r0), Math.abs(r1))) return false;
  } else {
    const dx = (tx - s.x) * s.facing;
    if (dx + hw < r0 || dx - hw > r1) return false;
  }
  const z0 = s.z + s.zr[0] * s.scale;
  const z1 = s.z + s.zr[1] * s.scale;
  return z1 >= tz && z0 <= tz + th * tScale;
};

export interface HitResult {
  damage: number;
  ko: boolean;
  blocked: boolean;
  heavy: boolean;
}

export interface HitOpts {
  dmgMul: number;
  /** Direction de la poussée. */
  dir: number;
  now: number;
}

/** Applique un coup à une cible. Renvoie null si le coup est ignoré. */
export const applyHit = (
  att: Actor | null,
  t: Actor,
  dmg: number,
  knock: Knock,
  kb: number,
  launch: number,
  stun: number,
  hitstop: number,
  o: HitOpts,
): HitResult | null => {
  if (!isVulnerable(t)) return null;
  const damage = Math.max(1, Math.round(dmg * o.dmgMul));
  t.hp -= damage;
  t.flash = 8;
  t.hitstop = hitstop;
  t.lastHitAt = o.now;
  if (att) att.hitstop = Math.max(att.hitstop, hitstop);
  const ko = t.hp <= 0;
  if (ko) t.hp = 0;
  if (t.team === 'hero') addRage(t, damage * 1.1);
  if (t.weapon && t.team === 'hero' && knock !== 'stagger') t.tag = 'drop';

  // Armure : les grosses brutes encaissent quelques coups sans broncher.
  let armor = 0;
  if (t.team === 'enemy') armor = enemyDef(t.kind).armor;
  const superArmor = t.state === 'attack' && !!t.move?.armor;
  if (!ko && (superArmor || (armor > 0 && knock === 'stagger'))) {
    t.armorHits++;
    if (superArmor || t.armorHits <= armor) {
      return { damage, ko, blocked: true, heavy: false };
    }
    t.armorHits = 0;
  }

  const k: Knock = ko ? 'launch' : knock;
  const heavyMul = 1 / Math.sqrt(t.weight);
  if (t.state === 'grab') releaseGrab(t);
  if (k === 'stagger' && t.z <= 0) {
    setState(t, 'hurt');
    t.stun = stun || 16;
    t.vx = kb * o.dir * heavyMul;
    t.vy = 0;
  } else {
    setState(t, 'fall');
    t.vz = Math.max(k === 'launch' ? launch || 5 : launch || 3, 2.5) * (ko ? 1.1 : 1);
    t.vx = Math.max(kb, 2) * o.dir * heavyMul;
    t.vy = 0;
    t.z = Math.max(t.z, 1);
    t.downs++;
  }
  t.facing = o.dir > 0 ? -1 : 1;
  return { damage, ko, blocked: false, heavy: k !== 'stagger' };
};

export const releaseGrab = (a: Actor, victim?: Actor): void => {
  a.grabId = 0;
  a.grabT = 0;
  if (victim && victim.state === 'grabbed') {
    setState(victim, 'hurt');
    victim.stun = 12;
    victim.vx = -victim.facing * 1.5;
  }
  if (a.state === 'grab') setState(a, 'idle');
};
