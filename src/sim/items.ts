import { DEPTH } from './constants';
import { applyHit, overlaps } from './combat';
import { newId } from './actor';
import type { Actor, Breakable, GameEvent, Hazard, Pickup, PickupKind, Projectile, ProjectileDef, Team } from './types';
import type { Rng } from '../core/rng';

export const HEAL: Partial<Record<PickupKind, number>> = { beignets: 20, brochette: 40, poisson: 999 };
export const POINTS: Partial<Record<PickupKind, number>> = { billets: 1000, montre: 3000 };
export const WEAPON_USES: Record<'barre' | 'batte' | 'pave', number> = { barre: 9, batte: 7, pave: 1 };

/** Ce dont la logique des objets a besoin du monde. */
export interface ItemWorld {
  actors: Actor[];
  pickups: Pickup[];
  breakables: Breakable[];
  projectiles: Projectile[];
  hazards: Hazard[];
  events: GameEvent[];
  rng: Rng;
  time: number;
  dmgTo(team: Team): number;
  credit(att: Actor | null, dmg: number, ko: boolean, target: Actor): void;
}

export const spawnPickup = (w: ItemWorld, kind: PickupKind, x: number, y: number, z = 20, uses?: number): void => {
  w.pickups.push({ id: newId(), kind, x, y, z, vz: 3, t: 0, uses });
};

export const updatePickups = (w: ItemWorld): void => {
  for (const p of w.pickups) {
    p.t++;
    if (p.z > 0 || p.vz > 0) {
      p.vz -= 0.5;
      p.z = Math.max(0, p.z + p.vz);
      if (p.z === 0) p.vz = 0;
    }
  }
  // Les armes au sol finissent par disparaître, pas la nourriture.
  w.pickups = w.pickups.filter((p) => !(p.t > 1500 && (p.kind === 'barre' || p.kind === 'batte' || p.kind === 'pave')));
};

/** Le héros ramasse ce qui est à ses pieds. Renvoie true si quelque chose a été pris. */
export const pickupAt = (w: ItemWorld, a: Actor): boolean => {
  const idx = w.pickups.findIndex((p) => p.z <= 2 && Math.abs(p.x - a.x) < 22 && Math.abs(p.y - a.y) < 13);
  if (idx < 0) return false;
  const p = w.pickups[idx];
  const heal = HEAL[p.kind];
  if (p.kind === 'barre' || p.kind === 'batte' || p.kind === 'pave') {
    if (a.weapon) spawnPickup(w, a.weapon, a.x - a.facing * 14, a.y, 10, a.weaponUses);
    a.weapon = p.kind;
    a.weaponUses = p.uses ?? WEAPON_USES[p.kind];
  } else if (heal !== undefined) {
    a.hp = Math.min(a.maxHp, a.hp + heal);
  } else if (p.kind === 'rage') {
    a.rage = 100;
  } else if (p.kind === 'vie') {
    a.lives++;
  } else {
    a.score += POINTS[p.kind] ?? 0;
  }
  w.pickups.splice(idx, 1);
  w.events.push({ type: 'pickup', kind: p.kind, x: p.x, y: p.y });
  return true;
};

export const hitBreakables = (w: ItemWorld, a: Actor): void => {
  const m = a.move;
  if (!m || m.damage <= 0) return;
  const shape = { x: a.x, y: a.y, z: a.z, facing: a.facing, scale: a.scale, reach: m.reach, zr: m.zr, depth: m.depth ?? 16, around: !!m.around };
  for (const b of w.breakables) {
    if (b.hp <= 0 || a.hitIds.includes(-b.id)) continue;
    if (!overlaps(shape, b.x, b.y, 0, 1, 18, 40)) continue;
    a.hitIds.push(-b.id);
    b.hp -= m.damage;
    b.shake = 8;
    w.events.push({ type: 'sfx', name: 'bois' });
    if (b.hp <= 0) {
      w.events.push({ type: 'break', x: b.x, y: b.y, kind: b.kind });
      if (b.drop) spawnPickup(w, b.drop, b.x, b.y, 24);
    }
  }
  w.breakables = w.breakables.filter((b) => b.hp > 0);
};

export const fireProjectile = (w: ItemWorld, a: Actor, def: ProjectileDef): void => {
  w.projectiles.push({
    id: newId(), def, team: a.team, owner: a.id,
    x: a.x + a.facing * 22 * a.scale, y: a.y, z: 52 * a.scale,
    vx: a.facing * def.speed, vz: def.arc ? 3.2 : 0, t: 0, dead: false,
  });
};

export const updateProjectiles = (w: ItemWorld): void => {
  for (const p of w.projectiles) {
    p.t++;
    p.x += p.vx;
    if (p.def.arc) {
      p.vz -= 0.18;
      p.z += p.vz;
      if (p.z <= 0) {
        p.dead = true;
        w.events.push({ type: 'break', x: p.x, y: p.y, kind: 'verre' });
      }
    }
    if (p.t > p.def.life) p.dead = true;
    if (p.dead) continue;
    for (const t of w.actors) {
      if (t.team === p.team || t.state === 'dead') continue;
      if (Math.abs(t.y - p.y) > 12 || Math.abs(t.x - p.x) > 16 * t.scale) continue;
      if (p.z < t.z - 6 || p.z > t.z + 86 * t.scale) continue;
      const owner = w.actors.find((o) => o.id === p.owner) ?? null;
      const res = applyHit(owner, t, p.def.damage, p.def.knock, 3, 3.5, 18, 6, { dmgMul: w.dmgTo(t.team), dir: Math.sign(p.vx) || 1, now: w.time });
      if (res) {
        p.dead = true;
        w.events.push({ type: 'hit', x: t.x, y: t.y, z: p.z, power: res.damage, team: t.team, heavy: res.heavy });
        w.credit(owner, res.damage, res.ko, t);
        if (p.def.kind === 'bouteille') w.events.push({ type: 'break', x: p.x, y: p.y, kind: 'verre' });
        break;
      }
    }
  }
  w.projectiles = w.projectiles.filter((p) => !p.dead);
};

export const spawnHazard = (w: ItemWorld, kind: Hazard['kind'], x: number, y: number): void => {
  w.hazards.push({ id: newId(), kind, x, y: Math.max(4, Math.min(DEPTH - 4, y)), t: 0, warn: kind === 'foudre' ? 64 : 76, done: false });
};

export const updateHazards = (w: ItemWorld): void => {
  for (const h of w.hazards) {
    h.t++;
    if (h.t === h.warn) {
      w.events.push({ type: 'sfx', name: h.kind === 'foudre' ? 'foudre' : 'metal' });
      w.events.push({ type: 'shake', power: 6 });
      for (const t of w.actors) {
        if (t.state === 'dead') continue;
        if (Math.abs(t.x - h.x) < 34 && Math.abs(t.y - h.y) < 16 && t.z < 40) {
          const res = applyHit(null, t, h.kind === 'foudre' ? 16 : 18, 'launch', 3, 5, 0, 6, { dmgMul: w.dmgTo(t.team), dir: t.x >= h.x ? 1 : -1, now: w.time });
          if (res) {
            w.events.push({ type: 'hit', x: t.x, y: t.y, z: 40, power: res.damage, team: t.team, heavy: true });
            if (t.team === 'enemy') w.credit(null, res.damage, res.ko, t);
          }
        }
      }
    }
    if (h.t > h.warn + 40) h.done = true;
  }
  w.hazards = w.hazards.filter((h) => !h.done);
};
