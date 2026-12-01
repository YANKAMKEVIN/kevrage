import { describe, expect, it } from 'vitest';
import { checksum, decode, defaultSave, encode, migrate, SAVE_VERSION, SaveStore, sanitize, type Storage } from '../src/save/save';

class Mem implements Storage {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

describe('sauvegarde', () => {
  it('aller-retour sans perte', () => {
    const d = defaultSave();
    d.progress.unlocked = 4;
    d.progress.stages['2'] = { score: 12345, grade: 'A', time: 3000 };
    d.run = { stage: 3, heroes: ['lina', 'ayo'], difficulty: 2, carry: [{ lives: 2, score: 100, rage: 40 }, { lives: 1, score: 50, rage: 0 }] };
    expect(decode(encode(d))).toEqual(d);
  });
  it('rejette une sauvegarde altérée (somme de contrôle)', () => {
    const s = encode(defaultSave()).replace('"unlocked\\":1', '"unlocked\\":6');
    expect(decode(s)).toBeNull();
  });
  it('rejette une version future et les données illisibles', () => {
    const body = JSON.stringify(defaultSave());
    expect(decode(JSON.stringify({ v: SAVE_VERSION + 1, data: body, sum: checksum(body) }))).toBeNull();
    expect(decode('{pas du json')).toBeNull();
    expect(decode(null)).toBeNull();
  });
  it('migre une sauvegarde v1', () => {
    const v1 = { options: { music: 0.3, sfx: 0.5, difficulty: 2 }, progress: { niveau: 5, cleared: { ayo: true } }, scores: [], stats: {} };
    const body = JSON.stringify(v1);
    const d = decode(JSON.stringify({ v: 1, data: body, sum: checksum(body) }))!;
    expect(d.progress.unlocked).toBe(5);
    expect(d.progress.cleared.ayo).toBe(true);
    expect(d.options.lowFx).toBe(false);
    expect(d.options.music).toBe(0.3);
    expect(migrate(SAVE_VERSION, { a: 1 })).toEqual({ a: 1 });
  });
  it('migre une sauvegarde v2 : la main fantôme ne revient pas à qui a déjà joué', () => {
    const wrap = (v: number, data: unknown): string => { const body = JSON.stringify(data); return JSON.stringify({ v, data: body, sum: checksum(body) }); };
    const v2 = (o: Record<string, unknown>) => ({ options: { music: 0.3 }, progress: { unlocked: 1 }, scores: [], stats: { games: 0 }, run: null, ...o });
    expect(SAVE_VERSION).toBe(3);
    expect(decode(wrap(2, v2({})))!.tutorialDone).toBe(false);
    expect(decode(wrap(2, v2({ stats: { games: 2 } })))!.tutorialDone).toBe(true);
    expect(decode(wrap(2, v2({ progress: { unlocked: 3 } })))!.tutorialDone).toBe(true);
    const d = decode(wrap(2, v2({ stats: { games: 1 } })))!;
    expect(d.options.music).toBe(0.3);
    expect(d.options.hero).toBe('ayo');
    // Une v1 passe aussi par la v2 : elle avait forcément une progression.
    expect(decode(wrap(1, { progress: { niveau: 2 }, stats: {} }))!.tutorialDone).toBe(true);
  });
  it('retient le premier geste guidé et le héros préféré', () => {
    const mem = new Mem();
    const a = new SaveStore(mem);
    expect(a.data.tutorialDone).toBe(false);
    a.data.tutorialDone = true;
    a.data.options.hero = 'lina';
    a.save();
    const b = new SaveStore(mem);
    expect(b.data.tutorialDone).toBe(true);
    expect(b.data.options.hero).toBe('lina');
    expect(sanitize({ options: { hero: 'inconnu' }, tutorialDone: 'oui' })).toMatchObject({ options: { hero: 'ayo' }, tutorialDone: false });
  });
  it('corrige les valeurs aberrantes au lieu de planter', () => {
    const d = sanitize({ options: { music: 9, difficulty: 'x' }, progress: { unlocked: 99 }, scores: [{ hero: 'inconnu', score: 5 }, { hero: 'ayo', score: 10, name: 'ABCDEFGHIJKLMN' }], run: { heroes: ['zz'] } });
    expect(d.options.music).toBe(1);
    expect(d.options.difficulty).toBe(1);
    expect(d.progress.unlocked).toBe(6);
    expect(d.scores).toHaveLength(1);
    expect(d.scores[0].name).toBe('ABCDEFGHIJ');
    expect(d.run).toBeNull();
  });
  it('se rabat sur la copie de secours si la principale est corrompue', () => {
    const mem = new Mem();
    const a = new SaveStore(mem);
    a.data.progress.unlocked = 3;
    a.save();
    a.data.progress.unlocked = 4;
    a.save();
    mem.setItem('kevrage.save', 'corrompu');
    const b = new SaveStore(mem);
    expect(b.source).toBe('secours');
    expect(b.data.progress.unlocked).toBe(3);
  });
  it('survit à un stockage indisponible', () => {
    const broken: Storage = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } };
    const s = new SaveStore(broken);
    expect(s.source).toBe('neuve');
    expect(s.save()).toBe(false);
    expect(new SaveStore(null).save()).toBe(false);
  });
  it('tableau des records trié et limité à 10', () => {
    const s = new SaveStore(new Mem());
    for (let i = 0; i < 14; i++) s.addScore(`J${i}`, i * 100, 'ayo', 'histoire');
    expect(s.data.scores).toHaveLength(10);
    expect(s.data.scores[0].score).toBe(1300);
    expect(s.addScore('TOP', 99999, 'lina', 'survie')).toBe(0);
  });
});
