import { addRage, grounded, moveTotal, physics, setState, startMove } from './actor';
import { releaseGrab } from './combat';
import { enemyDef } from './enemies';
import { GRAB_KNEE, HEROES, RAGE_MAX, THROW, WEAPON_MOVES } from './heroes';
import type { Actor, HeroId, Intent, MoveDef } from './types';

/** Services du monde dont le contrôleur a besoin (évite une dépendance circulaire). */
export interface ControlWorld {
  find(id: number): Actor | undefined;
  tryGrab(a: Actor): Actor | null;
  tryPickup(a: Actor): boolean;
  throwActor(a: Actor, victim: Actor, dir: number): void;
  emit(sfx: string): void;
  rageBurst(a: Actor): void;
}

const SPECIAL_RAGE = 30;
const JUMP_V = 8.6;

const findEnemyMove = (a: Actor, id: string): MoveDef | null => {
  const d = enemyDef(a.kind);
  return d.moves.find((m) => m.move.id === id)?.move ?? null;
};

const heroAttack = (a: Actor, it: Intent, w: ControlWorld): boolean => {
  const h = HEROES[a.kind as HeroId];
  if (it.rage && a.rage >= RAGE_MAX && grounded(a)) {
    a.rage = 0;
    startMove(a, h.rage);
    w.rageBurst(a);
    return true;
  }
  if (it.special) {
    const m = it.mx !== 0 ? h.spForward : h.spNeutral;
    if (it.mx !== 0) a.facing = it.mx > 0 ? 1 : -1;
    if (a.rage >= SPECIAL_RAGE) a.rage -= SPECIAL_RAGE;
    else if (m.hpCost) a.hp = Math.max(1, a.hp - m.hpCost);
    startMove(a, m);
    a.chain = 0;
    return true;
  }
  if (!it.attack) return false;
  if (w.tryPickup(a)) return true;
  if (a.weapon) {
    startMove(a, WEAPON_MOVES[a.weapon]);
    return true;
  }
  if (a.state === 'run') {
    startMove(a, h.dashAtk);
    return true;
  }
  a.chain = 0;
  startMove(a, h.combo[0]);
  return true;
};

const groundControl = (a: Actor, it: Intent, w: ControlWorld, prevMx: number): void => {
  const isHero = a.team === 'hero';
  if (isHero) {
    if (heroAttack(a, it, w)) return;
  } else if (it.move) {
    const m = findEnemyMove(a, it.move);
    if (m) {
      startMove(a, m);
      return;
    }
  }
  if (it.jump && isHero) {
    setState(a, 'jump');
    a.vz = JUMP_V;
    a.vx = it.mx * a.speed * (a.state === 'run' || a.runDir ? 1.6 : 1.05);
    a.vy = it.my * a.speed * 0.4;
    w.emit('saut');
    return;
  }
  // Course : double appui dans une direction (joueurs) ou demande de l'IA.
  if (isHero) {
    if (it.mx !== 0 && prevMx === 0) {
      if (a.tapT > 0 && a.tapDir === it.mx) a.runDir = it.mx;
      a.tapDir = it.mx;
      a.tapT = 14;
    }
    if (it.run && it.mx !== 0) a.runDir = it.mx;
    if (a.runDir !== 0 && it.mx !== a.runDir) a.runDir = 0;
  }
  const running = a.runDir !== 0;
  const sp = a.speed * (running ? 1.85 : 1);
  a.vx = it.mx * sp;
  a.vy = it.my * a.speed * 0.62;
  if (it.mx !== 0 && a.team === 'hero') a.facing = it.mx > 0 ? 1 : -1;
  const moving = it.mx !== 0 || it.my !== 0;
  const next = running ? 'run' : moving ? 'walk' : 'idle';
  if (a.state !== next) {
    if (next === 'walk' && a.state === 'idle') a.tapDir = it.mx || a.tapDir;
    setState(a, next);
  }
  if (moving) a.walkCycle += running ? 0.32 : 0.2;
  // Saisie : marcher contre un ennemi.
  if (isHero && it.mx !== 0 && !running) {
    const v = w.tryGrab(a);
    if (v) {
      setState(a, 'grab');
      a.grabId = v.id;
      a.grabT = 0;
      a.grabHits = 0;
      setState(v, 'grabbed');
      v.facing = a.facing === 1 ? -1 : 1;
      w.emit('saisie');
    }
  }
};

/** Met à jour un acteur selon son intention. Renvoie true si l'acteur vient d'atterrir. */
export const control = (a: Actor, it: Intent, w: ControlWorld): boolean => {
  if (a.hitstop > 0) {
    a.hitstop--;
    return false;
  }
  a.t++;
  if (a.invuln > 0) a.invuln--;
  if (a.flash > 0) a.flash--;
  if (a.pressT > 0) a.pressT--;
  if (it.attack && a.state === 'attack') a.pressT = 10;
  if (a.comboT > 0 && --a.comboT === 0) a.combo = 0;
  if (a.tapT > 0) a.tapT--;
  const prevMx = a.prevMx;
  a.prevMx = it.mx;
  if (a.state !== 'idle' && a.state !== 'walk' && a.state !== 'run') a.runDir = 0;
  if (a.armorHits > 0 && a.t % 90 === 0) a.armorHits = 0;

  switch (a.state) {
    case 'idle':
    case 'walk':
    case 'run':
      groundControl(a, it, w, prevMx);
      break;
    case 'jump':
      if (a.team === 'hero' && (it.attack || it.special) && a.t > 2) {
        const h = HEROES[a.kind as HeroId];
        startMove(a, h.jumpAtk);
      }
      break;
    case 'attack':
      attackStep(a, it, w);
      break;
    case 'hurt':
      a.vx *= 0.82;
      a.vy = 0;
      if (--a.stun <= 0) setState(a, 'idle');
      break;
    case 'grab':
      grabStep(a, it, w);
      break;
    case 'grabbed':
      a.vx = 0;
      a.vy = 0;
      break;
    case 'down':
      a.vx *= 0.7;
      if (a.hp <= 0) {
        if (a.t > 50) setState(a, 'dead');
      } else if (a.t > (a.team === 'hero' ? 26 : 36)) {
        setState(a, 'getup');
      }
      break;
    case 'getup':
      a.vx = 0;
      if (a.t > 18) {
        setState(a, 'idle');
        a.invuln = a.team === 'hero' ? 70 : 12;
      }
      break;
    case 'enter':
      a.vx = it.mx * a.speed;
      a.vy = it.my * a.speed * 0.5;
      a.walkCycle += 0.2;
      break;
    default:
      break;
  }

  if (a.state === 'grabbed') return false;
  const wasAir = a.z > 0;
  const landed = physics(a);
  if (landed) onLand(a, wasAir);
  if (grounded(a) && (a.state === 'idle' || a.state === 'walk' || a.state === 'run') && a.z === 0) a.vz = 0;
  return landed;
};

const onLand = (a: Actor, wasAir: boolean): void => {
  if (!wasAir) return;
  if (a.state === 'jump' || (a.state === 'attack' && a.move && a.move.hop === undefined && a.t > 1)) {
    setState(a, 'idle');
    a.vx = 0;
    a.vy = 0;
    a.pushT = 4;
  } else if (a.state === 'attack' && a.move?.hop) {
    // Le coup sauté continue au sol jusqu'à sa fin.
  } else if (a.state === 'fall' || a.state === 'thrown') {
    if (a.t > 6 && Math.abs(a.vx) > 2.4 && a.downs % 2 === 1 && a.state === 'fall' && a.tag !== 'bounced') {
      a.vz = 2.6;
      a.z = 0.5;
      a.vx *= 0.6;
      a.tag = 'bounced';
    } else {
      setState(a, 'down');
      a.tag = a.tag === 'drop' ? 'drop' : '';
      a.vx *= 0.4;
    }
  }
};

const attackStep = (a: Actor, it: Intent, w: ControlWorld): void => {
  const m = a.move!;
  a.moveT++;
  const t = a.moveT;
  const activeEnd = m.startup + m.active;
  if (m.lunge && t <= activeEnd) {
    a.vx = a.facing * m.lunge * (t < m.startup ? 0.6 : 1);
  } else if (a.z <= 0) {
    a.vx *= 0.7;
  }
  a.vy = a.team === 'hero' && m.around && m.multi ? it.my * a.speed * 0.5 : 0;
  if (m.multi && t >= m.startup && (t - m.startup) % m.multi === 0) a.hitIds = [];

  // Enchaînement du combo des héros.
  if (a.team === 'hero' && t >= activeEnd && a.pressT > 0) {
    const h = HEROES[a.kind as HeroId];
    const idx = h.combo.findIndex((c) => c.id === m.id);
    if (idx >= 0 && idx < h.combo.length - 1 && a.chainOk) {
      a.chain = idx + 1;
      a.chainOk = false;
      a.pressT = 0;
      startMove(a, h.combo[idx + 1]);
      return;
    }
  }
  const airborne = a.z > 0;
  if (t >= moveTotal(m) && !(airborne && !m.hop)) {
    a.chainOk = false;
    if (a.tag === 'kneeing') {
      a.tag = '';
      const v = w.find(a.grabId);
      if (v && v.state === 'grabbed') {
        a.state = 'grab';
        a.move = null;
        a.moveT = 0;
        return;
      }
      a.grabId = 0;
    }
    setState(a, a.z > 0 ? 'jump' : 'idle');
  }
};

const grabStep = (a: Actor, it: Intent, w: ControlWorld): void => {
  const v = w.find(a.grabId);
  a.grabT++;
  if (!v || v.state !== 'grabbed' || a.grabT > 110) {
    releaseGrab(a, v);
    return;
  }
  v.x = a.x + a.facing * 26 * a.scale;
  v.y = a.y + 0.1;
  v.z = 0;
  v.facing = a.facing === 1 ? -1 : 1;
  const backThrow = it.mx !== 0 && Math.sign(it.mx) !== a.facing;
  if ((it.attack && (backThrow || a.grabHits >= 2)) || it.jump) {
    const dir = backThrow || it.jump ? -a.facing : a.facing;
    a.facing = dir > 0 ? 1 : -1;
    w.throwActor(a, v, dir);
    startMove(a, THROW);
    addRage(a, 8);
    return;
  }
  if (it.attack) {
    a.grabHits++;
    a.state = 'attack';
    a.move = GRAB_KNEE;
    a.moveT = 0;
    a.hitIds = [];
    a.tag = 'kneeing';
  }
};
