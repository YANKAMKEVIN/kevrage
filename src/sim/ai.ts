import type { Rng } from '../core/rng';
import { enemyDef, type AiMove } from './enemies';
import { emptyIntent, type Actor, type Intent } from './types';

export interface AiContext {
  heroes: Actor[];
  rng: Rng;
  /** Nombre d'ennemis déjà engagés au contact de chaque héros. */
  engaged: Map<number, number>;
  aggression: number;
  camX: number;
  viewW: number;
}

const ALIGN = 7;

const pickTarget = (a: Actor, heroes: Actor[]): Actor | null => {
  let best: Actor | null = null;
  let bd = Infinity;
  for (const h of heroes) {
    if (h.state === 'dead' || h.respawn > 0) continue;
    const d = Math.abs(h.x - a.x) + Math.abs(h.y - a.y) * 2 + (h.state === 'down' ? 200 : 0);
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  return best;
};

const chooseMove = (a: Actor, dist: number, aligned: boolean, ctx: AiContext): AiMove | null => {
  const d = enemyDef(a.kind);
  const mem = a.ai!;
  const opts = d.moves.filter(
    (m) => (m.phase ?? 0) <= a.phase && dist >= m.range[0] && dist <= m.range[1] && (mem.moveCd[m.move.id] ?? 0) <= 0 &&
      (aligned || !!m.move.projectile || !!m.move.around),
  );
  if (!opts.length) return null;
  const total = opts.reduce((s, m) => s + m.weight, 0);
  let r = ctx.rng.next() * total;
  for (const m of opts) {
    r -= m.weight;
    if (r <= 0) return m;
  }
  return opts[opts.length - 1];
};

/** Décide de l'intention d'un ennemi pour cette image. */
export const think = (a: Actor, ctx: AiContext): Intent => {
  const it = emptyIntent();
  const mem = a.ai;
  if (!mem) return it;
  for (const k in mem.moveCd) if (mem.moveCd[k] > 0) mem.moveCd[k]--;
  if (mem.cooldown > 0) mem.cooldown--;
  const tgt = pickTarget(a, ctx.heroes);
  if (!tgt) return it;
  const d = enemyDef(a.kind);
  const dx = tgt.x - a.x;
  const dy = tgt.y - a.y;
  const dist = Math.abs(dx);
  const aligned = Math.abs(dy) <= ALIGN;
  const engagedCount = ctx.engaged.get(tgt.id) ?? 0;
  const melee = !d.keepAway;
  const canEngage = a.boss || engagedCount < 2 || dist < 50;

  // Décision offensive.
  if (mem.cooldown <= 0 && tgt.state !== 'down') {
    const choice = chooseMove(a, dist, aligned, ctx);
    if (choice && ctx.rng.chance(0.5 + ctx.aggression * 0.3)) {
      it.move = choice.move.id;
      mem.moveCd[choice.move.id] = choice.cooldown;
      mem.cooldown = Math.round(d.patience * (0.6 + ctx.rng.next() * 0.8) / (0.7 + ctx.aggression * 0.6));
      a.facing = dx >= 0 ? 1 : -1;
      return it;
    }
  }

  // Déplacement.
  mem.think--;
  if (mem.think <= 0) {
    mem.think = 20 + Math.floor(ctx.rng.next() * 30);
    const side = dx >= 0 ? -1 : 1; // se placer du côté où il est déjà
    if (!melee) {
      mem.mode = 'retreat';
      mem.tx = tgt.x + side * (d.keepAway! + ctx.rng.range(-20, 20));
      mem.ty = tgt.y + ctx.rng.range(-30, 30);
    } else if (canEngage) {
      mem.mode = 'approach';
      mem.tx = tgt.x + side * (30 * a.scale + ctx.rng.range(0, 8));
      mem.ty = tgt.y + ctx.rng.range(-3, 3);
    } else {
      mem.mode = 'circle';
      mem.tx = tgt.x + side * ctx.rng.range(90, 150);
      mem.ty = tgt.y + ctx.rng.range(-40, 40);
    }
    // Rester dans l'écran.
    mem.tx = Math.max(ctx.camX + 20, Math.min(ctx.camX + ctx.viewW - 20, mem.tx));
  }
  if (mem.mode === 'approach') {
    const side = dx >= 0 ? -1 : 1;
    mem.tx = tgt.x + side * 30 * a.scale;
    mem.ty = tgt.y;
  }
  const ex = mem.tx - a.x;
  const ey = mem.ty - a.y;
  if (Math.abs(ex) > 4) it.mx = Math.sign(ex);
  if (Math.abs(ey) > 2) it.my = Math.sign(ey);
  if (canEngage && melee) ctx.engaged.set(tgt.id, engagedCount + 1);
  a.facing = dx >= 0 ? 1 : -1;
  return it;
};
