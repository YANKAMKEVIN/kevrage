import { Rng } from '../core/rng';
import { createEnemy, createHero, inActive, isActive, isVulnerable, resetIds, setState } from './actor';
import { think, type AiContext } from './ai';
import { applyHit, overlaps, releaseGrab, shapeOf } from './combat';
import { DEPTH, VIEW_W } from './constants';
import { control, type ControlWorld } from './control';
import { BOSSES, enemyDef } from './enemies';
import { HEROES } from './heroes';
import {
  fireProjectile, hitBreakables, pickupAt, spawnHazard, spawnPickup, updateHazards, updatePickups, updateProjectiles, type ItemWorld,
} from './items';
import { STAGES, SURVIVAL_POOL, stageById, type Spawn, type StageDef } from './stages';
import type { Actor, Breakable, GameEvent, Hazard, HeroId, Intent, Pickup, Projectile, Team } from './types';
import { emptyIntent } from './types';

export type Mode = 'histoire' | 'survie';
export type Phase = 'intro' | 'play' | 'boss' | 'clear' | 'over';

export interface GameOpts {
  mode: Mode;
  stage: number;
  heroes: HeroId[];
  seed: number;
  difficulty: 0 | 1 | 2;
  lives?: number;
  /** État hérité du niveau précédent (vies, score, rage). */
  carry?: { lives: number; score: number; rage: number }[];
}

export const DIFF = [
  { name: 'Tranquille', dmg: 0.65, hp: 0.85, aggr: 0.15, lives: 5 },
  { name: 'Normal', dmg: 1, hp: 1, aggr: 0.5, lives: 3 },
  { name: 'Infernal', dmg: 1.35, hp: 1.25, aggr: 1, lives: 2 },
] as const;

export interface StageStats {
  time: number;
  damageTaken: number;
  maxCombo: number;
  kos: number;
}

/** Abscisse de départ du joueur 1 (le joueur 2 part 40 px derrière). */
export const HERO_START_X = 90;

/** Paliers du rang : chaque critère vaut 0, 1 ou 2 points (premier palier, puis second). */
export const GRADE_STEPS = {
  /** Temps sous le temps de référence × 1,5, puis sous le temps de référence. */
  time: [1.5, 1],
  /** Dégâts encaissés sous 160, puis sous 60. */
  damage: [160, 60],
  /** Meilleur enchaînement d'au moins 6, puis d'au moins 12 coups. */
  combo: [6, 12],
} as const;

/** Temps de référence d'un niveau, en secondes. */
export const parSeconds = (stage: StageDef | null): number => (stage ? stage.length * 0.09 + 50 : 200);

/** Points de chaque critère du rang (0, 1 ou 2). */
export const gradeParts = (s: StageStats, stage: StageDef | null): { time: number; damage: number; combo: number } => {
  const par = parSeconds(stage);
  const [t1, t2] = GRADE_STEPS.time;
  const [d1, d2] = GRADE_STEPS.damage;
  const [c1, c2] = GRADE_STEPS.combo;
  return {
    time: s.time / 60 < par * t2 ? 2 : s.time / 60 < par * t1 ? 1 : 0,
    damage: s.damageTaken < d2 ? 2 : s.damageTaken < d1 ? 1 : 0,
    combo: s.maxCombo >= c2 ? 2 : s.maxCombo >= c1 ? 1 : 0,
  };
};

export const gradeOf = (pts: number): 'S' | 'A' | 'B' | 'C' => (pts >= 5 ? 'S' : pts >= 4 ? 'A' : pts >= 2 ? 'B' : 'C');

export const grade = (s: StageStats, stage: StageDef | null): 'S' | 'A' | 'B' | 'C' => {
  const p = gradeParts(s, stage);
  return gradeOf(p.time + p.damage + p.combo);
};

export class Game implements ControlWorld, ItemWorld {
  readonly opts: GameOpts;
  readonly rng: Rng;
  readonly stage: StageDef;
  actors: Actor[] = [];
  pickups: Pickup[] = [];
  breakables: Breakable[] = [];
  projectiles: Projectile[] = [];
  hazards: Hazard[] = [];
  events: GameEvent[] = [];
  heroes: Actor[] = [];
  camX = 0;
  lockAt = -1;
  zoneIdx = 0;
  waveIdx = 0;
  pending: { s: Spawn; at: number }[] = [];
  phase: Phase = 'intro';
  time = 0;
  phaseT = 0;
  survivalWave = 0;
  bossId = 0;
  stats: StageStats = { time: 0, damageTaken: 0, maxCombo: 0, kos: 0 };
  private summonDone = new Set<string>();
  private hazardT = 0;
  private prevHp = new Map<number, number>();

  constructor(opts: GameOpts) {
    resetIds();
    this.opts = opts;
    this.rng = new Rng(opts.seed);
    this.stage = opts.mode === 'survie' ? STAGES[0] : stageById(opts.stage);
    const lives = opts.lives ?? DIFF[opts.difficulty].lives;
    opts.heroes.forEach((h, i) => {
      const a = createHero(h, i, HERO_START_X + i * 40, 50 + i * 30, opts.carry?.[i]?.lives ?? lives);
      a.score = opts.carry?.[i]?.score ?? 0;
      a.rage = opts.carry?.[i]?.rage ?? 0;
      this.actors.push(a);
      this.heroes.push(a);
    });
    if (opts.mode === 'histoire') {
      for (const b of this.stage.breakables) {
        this.breakables.push({ id: 9000 + this.breakables.length, kind: b.kind, x: b.x, y: b.y, hp: b.kind === 'etal' ? 24 : 14, drop: b.drop, shake: 0 });
      }
    }
  }

  get survival(): boolean {
    return this.opts.mode === 'survie';
  }

  get enemies(): Actor[] {
    return this.actors.filter((a) => a.team === 'enemy' && a.state !== 'dead');
  }

  get boss(): Actor | undefined {
    return this.actors.find((a) => a.id === this.bossId);
  }

  /** Arrière-plan affiché : en survie, il change toutes les 5 vagues. */
  get stageKey(): string {
    if (!this.survival) return this.stage.key;
    return STAGES[Math.floor(this.survivalWave / 5) % STAGES.length].key;
  }

  get stageLook(): StageDef['look'] {
    if (!this.survival) return this.stage.look;
    return STAGES[Math.floor(this.survivalWave / 5) % STAGES.length].look;
  }

  find(id: number): Actor | undefined {
    return this.actors.find((a) => a.id === id);
  }

  emit(name: string): void {
    this.events.push({ type: 'sfx', name });
  }

  dmgTo(team: Team): number {
    return team === 'hero' ? DIFF[this.opts.difficulty].dmg : 1;
  }

  private hpMul(): number {
    return DIFF[this.opts.difficulty].hp * (1 + 0.4 * (this.heroes.length - 1));
  }

  /** Crédite le héros auteur d'un coup : score, combo, KO. */
  credit(att: Actor | null, dmg: number, ko: boolean, target: Actor): void {
    if (target.team === 'hero') return;
    if (att && att.team === 'hero') {
      att.combo++;
      att.comboT = 70;
      this.stats.maxCombo = Math.max(this.stats.maxCombo, att.combo);
      att.score += Math.round(dmg * 10 * (1 + Math.min(att.combo, 30) * 0.05));
    }
    if (ko) {
      this.stats.kos++;
      const d = enemyDef(target.kind);
      const scorer = att && att.team === 'hero' ? att : this.heroes[0];
      scorer.score += d.score;
      this.events.push({ type: 'ko', id: target.id, boss: target.boss });
      if (!target.boss && this.rng.chance(0.07)) spawnPickup(this, this.rng.pick(['beignets', 'billets'] as const), target.x, target.y);
    }
  }

  tryGrab(a: Actor): Actor | null {
    for (const e of this.actors) {
      if (e.team === a.team || !isVulnerable(e)) continue;
      if (e.state !== 'idle' && e.state !== 'walk' && e.state !== 'hurt') continue;
      if (!enemyDef(e.kind).canBeGrabbed) continue;
      if (Math.abs(e.y - a.y) > 7) continue;
      const dx = (e.x - a.x) * a.facing;
      if (dx > 6 && dx < 30 * a.scale) return e;
    }
    return null;
  }

  tryPickup(a: Actor): boolean {
    return pickupAt(this, a);
  }

  throwActor(a: Actor, v: Actor, dir: number): void {
    a.grabId = 0;
    setState(v, 'thrown');
    v.x = a.x + dir * 10;
    v.z = 20;
    v.vz = 5.2;
    v.vx = dir * 6.2;
    v.facing = dir > 0 ? -1 : 1;
    v.tag = `par:${a.id}`;
    v.downs = 2;
  }

  rageBurst(a: Actor): void {
    this.events.push({ type: 'rage', player: a.player });
    this.events.push({ type: 'shake', power: 10 });
  }

  // ——— Boucle principale ———

  step(intents: Intent[]): void {
    this.events = [];
    this.time++;
    this.phaseT++;
    if (this.phase === 'intro') {
      if (this.phaseT > 90) this.setPhase('play');
    }
    if (this.phase !== 'over' && this.phase !== 'clear') this.stats.time++;
    this.prevHp.clear();
    for (const h of this.heroes) this.prevHp.set(h.id, h.hp);

    const ctx: AiContext = {
      heroes: this.heroes, rng: this.rng, engaged: new Map(), aggression: DIFF[this.opts.difficulty].aggr, camX: this.camX, viewW: VIEW_W,
    };
    for (const a of this.actors) {
      if (a.state === 'dead' && a.respawn === 0) continue;
      if (a.team === 'hero') {
        if (a.respawn > 0) {
          this.respawnStep(a);
          continue;
        }
        const it = this.phase === 'intro' || this.phase === 'clear' ? emptyIntent() : intents[a.player] ?? emptyIntent();
        control(a, it, this);
      } else {
        const it = this.enemyIntent(a, ctx);
        control(a, it, this);
      }
      this.boundActor(a);
    }
    this.fixGrabs();
    this.resolveAttacks();
    this.resolveThrown();
    this.resolvePush();
    updatePickups(this);
    updateProjectiles(this);
    updateHazards(this);
    for (const b of this.breakables) if (b.shake > 0) b.shake--;
    this.dropWeapons();
    this.checkHeroes();
    this.updateCamera();
    this.updateFlow();
    for (const h of this.heroes) {
      const before = this.prevHp.get(h.id) ?? h.hp;
      if (h.hp < before) this.stats.damageTaken += before - h.hp;
    }
    this.actors = this.actors.filter((a) => a.state !== 'dead' || a.team === 'hero' || a.t < 1);
  }

  private setPhase(p: Phase): void {
    this.phase = p;
    this.phaseT = 0;
  }

  private enemyIntent(a: Actor, ctx: AiContext): Intent {
    if (a.state === 'enter') {
      const it = emptyIntent();
      const target = a.ai!.ty;
      it.mx = a.x < this.camX + 30 ? 1 : a.x > this.camX + VIEW_W - 30 ? -1 : 0;
      it.my = Math.abs(a.y - target) > 2 ? Math.sign(target - a.y) : 0;
      a.facing = it.mx >= 0 ? 1 : -1;
      if (it.mx === 0) setState(a, 'idle');
      return it;
    }
    if (this.phase === 'intro' || this.phase === 'over') return emptyIntent();
    if (a.state !== 'idle' && a.state !== 'walk') return emptyIntent();
    return think(a, ctx);
  }

  private boundActor(a: Actor): void {
    if (a.team === 'hero') {
      const min = this.camX + 14;
      const max = this.camX + VIEW_W - 14;
      if (a.x < min) a.x = min;
      if (a.x > max) a.x = max;
    } else if (a.state !== 'enter' && a.state !== 'thrown' && a.state !== 'fall') {
      const min = this.camX - 10;
      const max = this.camX + VIEW_W + 10;
      if (a.x < min) a.x = min;
      if (a.x > max) a.x = max;
    }
    if (a.state === 'thrown' || a.state === 'fall') {
      a.x = Math.max(this.camX - 30, Math.min(this.camX + VIEW_W + 30, a.x));
    }
  }

  private respawnStep(a: Actor): void {
    a.respawn--;
    if (a.respawn === 0) {
      a.hp = a.maxHp;
      a.x = this.camX + 120 + a.player * 40;
      a.y = 50;
      a.z = 160;
      a.vz = 0;
      a.vx = 0;
      setState(a, 'jump');
      a.invuln = 150;
      a.weapon = null;
    }
  }

  private resolveAttacks(): void {
    for (const a of this.actors) {
      if (a.state !== 'attack' || !a.move || a.hitstop > 0 || !isActive(a)) continue;
      const m = a.move;
      if (m.projectile) {
        if (a.moveT === m.startup) {
          fireProjectile(this, a, m.projectile);
          if (a.weapon === 'pave') this.useWeapon(a);
        }
        continue;
      }
      if (!inActive(a)) continue;
      if (m.id === 'genou') {
        this.kneeHit(a);
        continue;
      }
      if (a.team === 'hero') hitBreakables(this, a);
      const shape = shapeOf(a, m);
      for (const t of this.actors) {
        if (t.team === a.team || a.hitIds.includes(t.id) || !isActive(t)) continue;
        if (!overlaps(shape, t.x, t.y, t.z, t.scale)) continue;
        a.hitIds.push(t.id);
        const dir = m.around ? (t.x >= a.x ? 1 : -1) : a.facing;
        const dmg = a.team === 'hero' ? m.damage : m.damage;
        const res = applyHit(a, t, dmg, m.knock, m.kb, m.launch ?? 0, m.stun ?? 0, m.hitstop ?? 5, { dmgMul: this.dmgTo(t.team), dir, now: this.time });
        if (!res) continue;
        a.chainOk = true;
        if (a.team === 'hero') {
          a.rage = Math.min(100, a.rage + (m.rageGain ?? 0));
          if (a.weapon && (m.id === 'barre' || m.id === 'batte')) this.useWeapon(a);
        }
        this.events.push({ type: 'hit', x: t.x, y: t.y, z: t.z + 52 * t.scale, power: res.damage, team: t.team, heavy: res.heavy || res.damage >= 12 });
        if (res.heavy) this.events.push({ type: 'shake', power: Math.min(8, 2 + res.damage / 4) });
        this.credit(a, res.damage, res.ko, t);
        this.checkBossPhase(t);
      }
    }
  }

  /** Libère les ennemis saisis dont le héros a lâché prise (coup reçu, etc.). */
  private fixGrabs(): void {
    for (const v of this.actors) {
      if (v.state !== 'grabbed') continue;
      const holder = this.actors.find((a) => a.grabId === v.id && (a.state === 'grab' || (a.state === 'attack' && a.tag === 'kneeing')));
      if (!holder) {
        setState(v, 'hurt');
        v.stun = 10;
      }
    }
  }

  private kneeHit(a: Actor): void {
    if (a.moveT !== a.move!.startup) return;
    const v = this.find(a.grabId);
    if (!v || v.state !== 'grabbed') return;
    const dmg = a.move!.damage;
    v.hp -= dmg;
    v.flash = 8;
    a.hitstop = 5;
    v.hitstop = 5;
    a.rage = Math.min(100, a.rage + 4);
    this.events.push({ type: 'hit', x: v.x, y: v.y, z: 50, power: dmg, team: v.team, heavy: false });
    const ko = v.hp <= 0;
    if (ko) {
      v.hp = 0;
      releaseGrab(a);
      setState(v, 'fall');
      v.vz = 5;
      v.vx = a.facing * 3;
      v.z = 1;
    }
    this.credit(a, dmg, ko, v);
  }

  private useWeapon(a: Actor): void {
    a.weaponUses--;
    if (a.weaponUses <= 0) {
      if (a.weapon !== 'pave') this.events.push({ type: 'break', x: a.x, y: a.y, kind: 'arme' });
      a.weapon = null;
    }
  }

  private dropWeapons(): void {
    for (const h of this.heroes) {
      if (h.tag === 'drop' && h.weapon) {
        if (h.weapon !== 'pave') spawnPickup(this, h.weapon, h.x, h.y, 30, h.weaponUses);
        h.weapon = null;
      }
      if (h.tag === 'drop') h.tag = '';
    }
  }

  /** Un ennemi projeté percute ceux qu'il croise. */
  private resolveThrown(): void {
    for (const v of this.actors) {
      if (v.state !== 'thrown') continue;
      const thrower = this.find(Number(v.tag.split(':')[1] ?? 0)) ?? null;
      if (v.t === 1) {
        const dmg = thrower ? HEROES[thrower.kind as HeroId]?.throwDmg ?? 16 : 16;
        v.hp = Math.max(0, v.hp - dmg);
        this.events.push({ type: 'shake', power: 5 });
        if (thrower) this.credit(thrower, dmg, v.hp <= 0, v);
      }
      for (const t of this.actors) {
        if (t === v || t.team !== v.team || !isVulnerable(t) || v.hitIds.includes(t.id)) continue;
        if (Math.abs(t.y - v.y) > 14 || Math.abs(t.x - v.x) > 26) continue;
        v.hitIds.push(t.id);
        const res = applyHit(thrower, t, 14, 'down', 4, 4, 0, 6, { dmgMul: 1, dir: Math.sign(v.vx) || 1, now: this.time });
        if (res) {
          this.events.push({ type: 'hit', x: t.x, y: t.y, z: 40, power: res.damage, team: t.team, heavy: true });
          this.credit(thrower, res.damage, res.ko, t);
        }
      }
    }
  }

  /** Les corps ne se superposent pas tout à fait. */
  private resolvePush(): void {
    const list = this.actors.filter((a) => a.state === 'idle' || a.state === 'walk');
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (a.team !== b.team) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (Math.abs(dx) < 18 && Math.abs(dy) < 8) {
          const s = dx === 0 ? (a.id < b.id ? 1 : -1) : Math.sign(dx);
          a.x -= s * 0.6;
          b.x += s * 0.6;
          a.y = Math.max(0, Math.min(DEPTH, a.y - Math.sign(dy || 1) * 0.3));
        }
      }
    }
  }

  private checkHeroes(): void {
    let alive = 0;
    for (const h of this.heroes) {
      if (h.state === 'dead' && h.respawn === 0 && h.lives > 0) {
        h.lives--;
        if (h.lives > 0) {
          h.respawn = 60;
        }
      }
      if (h.lives > 0) alive++;
    }
    if (alive === 0 && this.phase !== 'over') {
      this.setPhase('over');
      this.events.push({ type: 'gameOver' });
    }
  }

  /** Continuer après un game over : vies rendues, score divisé. */
  continueGame(): void {
    for (const h of this.heroes) {
      h.lives = DIFF[this.opts.difficulty].lives;
      h.score = Math.floor(h.score / 2);
      h.respawn = 1;
      h.state = 'dead';
    }
    this.setPhase(this.bossId ? 'boss' : 'play');
  }

  private checkBossPhase(t: Actor): void {
    if (!t.boss) return;
    const d = BOSSES[t.kind];
    const ratio = t.hp / t.maxHp;
    if (t.phase === 0 && ratio <= 0.5) {
      t.phase = 1;
      this.events.push({ type: 'say', text: 'Assez joué !', who: d.name });
    }
    for (const s of d.summons ?? []) {
      const key = `${t.id}:${s.at}`;
      if (ratio <= s.at && !this.summonDone.has(key)) {
        this.summonDone.add(key);
        s.kinds.forEach((k, i) => this.spawn({ kind: k, side: i % 2 ? 'L' : 'R' }));
      }
    }
  }

  private updateCamera(): void {
    const live = this.heroes.filter((h) => h.lives > 0 && h.respawn === 0 && h.state !== 'dead');
    if (!live.length || this.survival) return;
    const lead = Math.max(...live.map((h) => h.x));
    const back = Math.min(...live.map((h) => h.x));
    let target = lead - VIEW_W * 0.45;
    target = Math.min(target, back - 40); // ne pas laisser un joueur derrière
    const max = this.lockAt >= 0 ? this.lockAt : this.stage.length;
    target = Math.min(target, max);
    if (target > this.camX) this.camX = Math.min(this.camX + 4, target);
  }

  private updateFlow(): void {
    if (this.phase === 'over' || this.phase === 'clear') return;
    // Apparitions différées.
    for (const p of this.pending) {
      if (this.time >= p.at) this.spawnNow(p.s);
    }
    this.pending = this.pending.filter((p) => this.time < p.at);
    if (this.survival) {
      this.survivalFlow();
      return;
    }
    if (this.stage.hazard && this.phase !== 'intro') {
      this.hazardT++;
      if (this.hazardT >= this.stage.hazard.every) {
        this.hazardT = 0;
        const live = this.heroes.filter((h) => h.lives > 0 && h.respawn === 0);
        const h = live.length ? this.rng.pick(live) : null;
        if (h) spawnHazard(this, this.stage.hazard.kind, h.x + this.rng.range(-20, 20), h.y + this.rng.range(-10, 10));
      }
    }
    const zones = this.stage.zones;
    if (this.phase === 'play') {
      if (this.lockAt < 0 && this.zoneIdx < zones.length && this.camX >= zones[this.zoneIdx].at - 1) {
        this.lockAt = zones[this.zoneIdx].at;
        this.camX = this.lockAt;
        this.waveIdx = 0;
        this.launchWave(zones[this.zoneIdx].waves[0]);
      } else if (this.lockAt >= 0 && this.enemies.length === 0 && this.pending.length === 0) {
        const z = zones[this.zoneIdx];
        this.waveIdx++;
        if (this.waveIdx < z.waves.length) {
          this.launchWave(z.waves[this.waveIdx]);
        } else {
          this.lockAt = -1;
          this.zoneIdx++;
          this.events.push({ type: 'go' });
        }
      }
      if (this.lockAt < 0 && this.zoneIdx >= zones.length && this.camX >= this.stage.length - 1) {
        this.lockAt = this.stage.length;
        this.setPhase('boss');
        const b = this.spawnNow({ kind: this.stage.boss, side: 'R', y: 56 });
        this.bossId = b.id;
        const d = BOSSES[this.stage.boss];
        this.events.push({ type: 'boss', name: d.name, title: d.title ?? '' });
        this.events.push({ type: 'say', text: this.stage.bossLine, who: d.name });
        if (this.stage.boss === 'zap') {
          const twin = this.spawnNow({ kind: 'zap', side: 'L', y: 30, pal: 1 });
          twin.tag = 'jumelle';
        }
      }
    } else if (this.phase === 'boss') {
      if (this.enemies.length === 0 && this.pending.length === 0 && this.phaseT > 30) {
        this.setPhase('clear');
        this.events.push({ type: 'stageClear' });
      }
    }
  }

  private survivalFlow(): void {
    if (this.phase === 'intro') return;
    if (this.enemies.length === 0 && this.pending.length === 0) {
      this.survivalWave++;
      const n = this.survivalWave;
      if (n % 5 === 0) {
        const keys = Object.keys(BOSSES);
        const b = this.spawnNow({ kind: keys[(n / 5 - 1) % keys.length], side: 'R', y: 56 });
        b.hp = b.maxHp = Math.round(b.maxHp * (0.55 + n * 0.02));
        this.events.push({ type: 'boss', name: b.name, title: `Vague ${n}` });
      } else {
        const count = Math.min(7, 2 + Math.floor(n / 2));
        const pool = SURVIVAL_POOL.slice(0, Math.min(SURVIVAL_POOL.length, 2 + Math.floor(n / 2)));
        const wave: Spawn[] = [];
        for (let i = 0; i < count; i++) wave.push({ kind: this.rng.pick(pool), side: i % 2 ? 'L' : 'R', delay: i * 25 });
        this.launchWave(wave);
        if (n % 3 === 0) spawnPickup(this, this.rng.pick(['brochette', 'beignets', 'barre', 'pave'] as const), this.rng.range(150, 490), this.rng.range(10, 100), 120);
      }
      this.events.push({ type: 'say', text: `Vague ${n}`, who: '' });
    }
  }

  private launchWave(wave: Spawn[]): void {
    for (const s of wave) {
      if (s.delay) this.pending.push({ s, at: this.time + s.delay });
      else this.spawnNow(s);
    }
  }

  private spawn(s: Spawn): void {
    this.spawnNow(s);
  }

  private spawnNow(s: Spawn): Actor {
    const x = s.side === 'L' ? this.camX - 40 : this.camX + VIEW_W + 40;
    const y = s.y ?? this.rng.range(8, DEPTH - 8);
    const pal = s.pal ?? this.rng.int(0, 3);
    const a = createEnemy(s.kind, x, y, this.hpMul(), pal);
    a.ai!.ty = y;
    a.state = 'enter';
    a.facing = s.side === 'L' ? 1 : -1;
    this.actors.push(a);
    return a;
  }

  /** Progrès 0..1 dans le niveau (pour la mini-carte du HUD). */
  get progress(): number {
    if (this.survival) return 0;
    return Math.min(1, this.camX / this.stage.length);
  }
}
