import type { Game } from '../sim/game';
import { HEROES, RAGE_MAX } from '../sim/heroes';
import { HEAL } from '../sim/items';
import type { Actor, HeroId, Intent } from '../sim/types';
import { emptyIntent } from '../sim/types';
import { VIEW_W } from '../sim/constants';

/**
 * Bot de parcours : joue un héros comme un joueur raisonnable.
 * Sert aux tests (le jeu doit être finissable) et au mode démo de l'écran titre.
 */
export class Bot {
  private tick = 0;
  constructor(readonly player: number) {}

  intent(g: Game): Intent {
    this.tick++;
    const it = emptyIntent();
    const me = g.heroes[this.player];
    if (!me || me.respawn > 0 || me.state === 'dead') return it;
    if (me.state === 'grab') {
      it.attack = this.tick % 6 === 0;
      return it;
    }
    if (me.state === 'attack') {
      it.attack = this.tick % 3 === 0;
      return it;
    }
    if (me.state !== 'idle' && me.state !== 'walk' && me.state !== 'run') return it;

    // Danger venu du ciel : s'écarter.
    for (const h of g.hazards) {
      if (h.t < h.warn && Math.abs(h.x - me.x) < 46 && Math.abs(h.y - me.y) < 22) {
        it.my = me.y > h.y ? 1 : -1;
        if (me.y < 12) it.my = 1;
        if (me.y > 100) it.my = -1;
        it.mx = me.x > h.x ? 1 : -1;
        return it;
      }
    }

    const foes = g.enemies.filter((e) => e.state !== 'enter' || (e.x > g.camX && e.x < g.camX + VIEW_W));
    const hpRatio = me.hp / me.maxHp;

    // Nourriture quand la vie baisse, arme si on n'en a pas.
    const want = g.pickups.find((p) => {
      if (p.x < g.camX + 16 || p.x > g.camX + VIEW_W - 16) return false;
      const heal = HEAL[p.kind];
      if (heal !== undefined) return hpRatio < (heal > 100 ? 0.6 : 0.75);
      if (p.kind === 'billets' || p.kind === 'montre' || p.kind === 'rage' || p.kind === 'vie') return true;
      return !me.weapon && foes.length > 0;
    });
    const nearFoes = foes.filter((e) => Math.abs(e.x - me.x) < 70 && Math.abs(e.y - me.y) < 24 && e.state !== 'down');
    if (want && (nearFoes.length === 0 || hpRatio < 0.35)) {
      return this.goTo(me, want.x, want.y, it, true);
    }

    if (me.rage >= RAGE_MAX && (nearFoes.length >= 2 || nearFoes.some((e) => e.boss))) {
      it.rage = true;
      return it;
    }
    if (me.rage >= 30 && nearFoes.length >= 3) {
      it.special = true;
      return it;
    }

    if (foes.length === 0) {
      // Casser les caisses sur le chemin, sinon avancer.
      const b = g.breakables.find((k) => k.x > g.camX && k.x < g.camX + VIEW_W - 20);
      if (b) {
        const side = me.x < b.x ? -1 : 1;
        if (Math.abs(me.y - b.y) < 6 && Math.abs(me.x - (b.x + side * 30)) < 14) {
          me.facing = side > 0 ? -1 : 1;
          it.attack = this.tick % 4 === 0;
          return it;
        }
        return this.goTo(me, b.x + side * 30, b.y, it, false);
      }
      it.mx = 1;
      it.run = g.lockAt < 0;
      if (me.y < 40) it.my = 1;
      else if (me.y > 70) it.my = -1;
      return it;
    }

    const target = this.pickTarget(me, foes);
    if (!target) return it;
    const h = HEROES[me.kind as HeroId];
    const reach = me.weapon === 'barre' || me.weapon === 'batte' ? 56 : h.combo[0].reach[1] * me.scale - 4;
    const dx = target.x - me.x;
    const dy = target.y - me.y;
    const side = dx >= 0 ? -1 : 1;
    if (target.state === 'down' || target.state === 'getup' || target.state === 'fall') {
      // Se replacer en attendant qu'il se relève.
      return this.goTo(me, target.x + side * (reach - 6), target.y, it, false);
    }
    if (me.weapon === 'pave' && Math.abs(dy) < 6 && Math.abs(dx) > 60) {
      me.facing = dx > 0 ? 1 : -1;
      it.attack = true;
      return it;
    }
    if (Math.abs(dy) <= 5 && Math.abs(dx) <= reach && Math.abs(dx) >= 6) {
      if (Math.sign(dx) !== me.facing) {
        it.mx = Math.sign(dx);
        return it;
      }
      it.attack = this.tick % 2 === 0;
      return it;
    }
    return this.goTo(me, target.x + side * Math.min(reach - 8, 34), target.y, it, Math.abs(dx) > 200);
  }

  private pickTarget(me: Actor, foes: Actor[]): Actor | null {
    let best: Actor | null = null;
    let bd = Infinity;
    for (const e of foes) {
      const d = Math.abs(e.x - me.x) + Math.abs(e.y - me.y) * 2.5 + (e.state === 'down' ? 120 : 0) + (e.state === 'enter' ? 80 : 0);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private goTo(me: Actor, x: number, y: number, it: Intent, pressOnArrive: boolean): Intent {
    const ex = x - me.x;
    const ey = y - me.y;
    if (Math.abs(ex) > 5) it.mx = Math.sign(ex);
    if (Math.abs(ey) > 3) it.my = Math.sign(ey);
    if (pressOnArrive && Math.abs(ex) < 16 && Math.abs(ey) < 10) it.attack = this.tick % 3 === 0;
    it.run = Math.abs(ex) > 180;
    return it;
  }
}

/** Fait jouer une partie complète en simulation pure. Renvoie le résultat. */
export const runHeadless = (g: Game, maxTicks = 60 * 60 * 12): { cleared: boolean; over: boolean; ticks: number } => {
  const bots = g.heroes.map((_, i) => new Bot(i));
  let t = 0;
  while (t < maxTicks) {
    g.step(bots.map((b) => b.intent(g)));
    t++;
    if (g.phase === 'clear' && g.phaseT > 10) return { cleared: true, over: false, ticks: t };
    if (g.phase === 'over') return { cleared: false, over: true, ticks: t };
  }
  return { cleared: false, over: false, ticks: t };
};
