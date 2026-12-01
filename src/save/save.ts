/**
 * Sauvegarde versionnée et robuste :
 * - format JSON enveloppé { v, data, sum } avec somme de contrôle,
 * - migrations successives depuis les anciennes versions,
 * - copie de secours : si la sauvegarde principale est corrompue, on relit la précédente,
 * - validation champ par champ (une valeur aberrante est remplacée par sa valeur par défaut).
 */
import type { HeroId } from '../sim/types';

export const SAVE_VERSION = 3;
const KEY = 'kevrage.save';
const BACKUP = 'kevrage.save.bak';

export interface StageRecord {
  score: number;
  grade: 'S' | 'A' | 'B' | 'C';
  time: number;
}

export interface Run {
  stage: number;
  heroes: HeroId[];
  difficulty: 0 | 1 | 2;
  carry: { lives: number; score: number; rage: number }[];
}

export interface SaveData {
  options: { music: number; sfx: number; difficulty: 0 | 1 | 2; vibration: boolean; touch: 'auto' | 'on' | 'off'; lowFx: boolean; hero: HeroId };
  progress: {
    unlocked: number;
    cleared: Partial<Record<HeroId, boolean>>;
    stages: Record<string, StageRecord>;
    survivalBest: number;
    survivalWave: number;
  };
  scores: { name: string; score: number; hero: HeroId; mode: 'histoire' | 'survie'; date: string }[];
  stats: { kos: number; playTime: number; maxCombo: number; continues: number; games: number };
  run: Run | null;
  /** Premier geste guidé déjà fait : la main fantôme ne revient plus. */
  tutorialDone: boolean;
}

export const defaultSave = (): SaveData => ({
  options: { music: 0.6, sfx: 0.8, difficulty: 1, vibration: true, touch: 'auto', lowFx: false, hero: 'ayo' },
  progress: { unlocked: 1, cleared: {}, stages: {}, survivalBest: 0, survivalWave: 0 },
  scores: [],
  stats: { kos: 0, playTime: 0, maxCombo: 0, continues: 0, games: 0 },
  run: null,
  tutorialDone: false,
});

export interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

/** Somme de contrôle simple (FNV-1a 32 bits). */
export const checksum = (s: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
};

type Migration = (d: Record<string, unknown>) => Record<string, unknown>;

/** migrations[n] transforme une sauvegarde de version n en version n + 1. */
const MIGRATIONS: Record<number, Migration> = {
  // v1 : pas de mode survie ni d'options d'effets ; la progression s'appelait « niveau ».
  1: (d) => {
    const p = (d.progress ?? {}) as Record<string, unknown>;
    const opts = (d.options ?? {}) as Record<string, unknown>;
    return {
      ...d,
      options: { ...opts, lowFx: false },
      progress: { ...p, unlocked: p.unlocked ?? p.niveau ?? 1, survivalBest: 0, survivalWave: 0 },
    };
  },
  // v2 : pas de premier geste guidé. Quiconque a déjà lancé une partie sait se battre : pas de main.
  2: (d) => {
    const p = (d.progress ?? {}) as Record<string, unknown>;
    const st = (d.stats ?? {}) as Record<string, unknown>;
    const played = (typeof st.games === 'number' && st.games > 0) || (typeof p.unlocked === 'number' && p.unlocked > 1) || !!d.run;
    return { ...d, tutorialDone: played };
  },
};

export const migrate = (v: number, data: Record<string, unknown>): Record<string, unknown> => {
  let d = data;
  for (let n = v; n < SAVE_VERSION; n++) {
    const m = MIGRATIONS[n];
    if (m) d = m(d);
  }
  return d;
};

const num = (v: unknown, def: number, min: number, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;
const bool = (v: unknown, def: boolean): boolean => (typeof v === 'boolean' ? v : def);
const HEROES: HeroId[] = ['ayo', 'bassek', 'lina'];
const isHero = (v: unknown): v is HeroId => typeof v === 'string' && (HEROES as string[]).includes(v);
const isGrade = (v: unknown): v is StageRecord['grade'] => v === 'S' || v === 'A' || v === 'B' || v === 'C';

/** Valide et complète une sauvegarde lue (jamais d'exception). */
export const sanitize = (raw: Record<string, unknown>): SaveData => {
  const d = defaultSave();
  const o = (raw.options ?? {}) as Record<string, unknown>;
  d.options.music = num(o.music, d.options.music, 0, 1);
  d.options.sfx = num(o.sfx, d.options.sfx, 0, 1);
  d.options.difficulty = num(o.difficulty, 1, 0, 2) as 0 | 1 | 2;
  d.options.vibration = bool(o.vibration, true);
  d.options.touch = o.touch === 'on' || o.touch === 'off' ? o.touch : 'auto';
  d.options.lowFx = bool(o.lowFx, false);
  d.options.hero = isHero(o.hero) ? o.hero : 'ayo';
  const p = (raw.progress ?? {}) as Record<string, unknown>;
  d.progress.unlocked = Math.round(num(p.unlocked, 1, 1, 6));
  const cl = (p.cleared ?? {}) as Record<string, unknown>;
  for (const h of HEROES) if (cl[h] === true) d.progress.cleared[h] = true;
  const st = (p.stages ?? {}) as Record<string, unknown>;
  for (const [k, v] of Object.entries(st)) {
    const r = v as Record<string, unknown>;
    if (r && isGrade(r.grade)) d.progress.stages[k] = { score: num(r.score, 0, 0, 1e9), grade: r.grade, time: num(r.time, 0, 0, 1e9) };
  }
  d.progress.survivalBest = num(p.survivalBest, 0, 0, 1e9);
  d.progress.survivalWave = num(p.survivalWave, 0, 0, 1e6);
  if (Array.isArray(raw.scores)) {
    d.scores = raw.scores
      .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
      .filter((s) => isHero(s.hero) && typeof s.score === 'number')
      .map((s) => ({
        name: String(s.name ?? '???').slice(0, 10),
        score: num(s.score, 0, 0, 1e9),
        hero: s.hero as HeroId,
        mode: (s.mode === 'survie' ? 'survie' : 'histoire') as 'histoire' | 'survie',
        date: String(s.date ?? ''),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }
  const s = (raw.stats ?? {}) as Record<string, unknown>;
  d.stats.kos = num(s.kos, 0, 0, 1e9);
  d.stats.playTime = num(s.playTime, 0, 0, 1e12);
  d.stats.maxCombo = num(s.maxCombo, 0, 0, 1e6);
  d.stats.continues = num(s.continues, 0, 0, 1e9);
  d.stats.games = num(s.games, 0, 0, 1e9);
  const r = raw.run as Record<string, unknown> | null | undefined;
  if (r && Array.isArray(r.heroes) && r.heroes.length >= 1 && r.heroes.length <= 2 && r.heroes.every(isHero) && Array.isArray(r.carry)) {
    d.run = {
      stage: Math.round(num(r.stage, 1, 1, 6)),
      heroes: r.heroes as HeroId[],
      difficulty: num(r.difficulty, 1, 0, 2) as 0 | 1 | 2,
      carry: (r.carry as Record<string, unknown>[]).slice(0, 2).map((c) => ({
        lives: Math.round(num(c?.lives, 3, 1, 9)), score: num(c?.score, 0, 0, 1e9), rage: num(c?.rage, 0, 0, 100),
      })),
    };
    while (d.run.carry.length < d.run.heroes.length) d.run.carry.push({ lives: 3, score: 0, rage: 0 });
  }
  d.tutorialDone = bool(raw.tutorialDone, false);
  return d;
};

export const encode = (data: SaveData): string => {
  const body = JSON.stringify(data);
  return JSON.stringify({ v: SAVE_VERSION, data: body, sum: checksum(body) });
};

/** Décode une chaîne ; renvoie null si elle est illisible ou corrompue. */
export const decode = (s: string | null): SaveData | null => {
  if (!s) return null;
  try {
    const env = JSON.parse(s) as { v?: unknown; data?: unknown; sum?: unknown };
    if (typeof env.data !== 'string' || typeof env.v !== 'number') return null;
    if (env.sum !== checksum(env.data)) return null;
    if (env.v > SAVE_VERSION) return null;
    const raw = JSON.parse(env.data) as Record<string, unknown>;
    return sanitize(migrate(env.v, raw));
  } catch {
    return null;
  }
};

export class SaveStore {
  data: SaveData;
  /** Indique d'où vient la sauvegarde chargée (pour les tests et le diagnostic). */
  source: 'principale' | 'secours' | 'neuve' = 'neuve';

  constructor(private storage: Storage | null) {
    this.data = this.load();
  }

  private safeGet(k: string): string | null {
    try {
      return this.storage?.getItem(k) ?? null;
    } catch {
      return null;
    }
  }

  load(): SaveData {
    const main = decode(this.safeGet(KEY));
    if (main) {
      this.source = 'principale';
      return main;
    }
    const bak = decode(this.safeGet(BACKUP));
    if (bak) {
      this.source = 'secours';
      return bak;
    }
    this.source = 'neuve';
    return defaultSave();
  }

  save(): boolean {
    if (!this.storage) return false;
    try {
      const prev = this.storage.getItem(KEY);
      if (prev && decode(prev)) this.storage.setItem(BACKUP, prev);
      this.storage.setItem(KEY, encode(this.data));
      return true;
    } catch {
      return false;
    }
  }

  reset(): void {
    this.data = defaultSave();
    try {
      this.storage?.removeItem(KEY);
      this.storage?.removeItem(BACKUP);
    } catch {
      /* stockage indisponible */
    }
  }

  addScore(name: string, score: number, hero: HeroId, mode: 'histoire' | 'survie'): number {
    const entry = { name: name.slice(0, 10) || 'KEV', score, hero, mode, date: new Date().toISOString().slice(0, 10) };
    this.data.scores.push(entry);
    this.data.scores.sort((a, b) => b.score - a.score);
    this.data.scores = this.data.scores.slice(0, 10);
    return this.data.scores.indexOf(entry);
  }
}
