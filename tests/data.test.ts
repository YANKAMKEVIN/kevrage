import { describe, expect, it } from 'vitest';
import { BOSSES, ENEMIES, enemyDef } from '../src/sim/enemies';
import { HEROES, HERO_IDS } from '../src/sim/heroes';
import { STAGES } from '../src/sim/stages';
import { ATTACKS, poseFor } from '../src/render/poses';
import { ENEMY_LOOKS, HERO_LOOKS } from '../src/render/looks';
import { createEnemy, createHero, startMove } from '../src/sim/actor';
import type { ActorState, MoveDef } from '../src/sim/types';

const allMoves = (): MoveDef[] => [
  ...HERO_IDS.flatMap((id) => { const h = HEROES[id]; return [...h.combo, h.jumpAtk, h.dashAtk, h.spNeutral, h.spForward, h.rage]; }),
  ...Object.values({ ...ENEMIES, ...BOSSES }).flatMap((e) => e.moves.map((m) => m.move)),
];

describe('cohérence des données', () => {
  it('chaque niveau référence des ennemis et un boss existants', () => {
    for (const st of STAGES) {
      expect(BOSSES[st.boss]).toBeDefined();
      for (const z of st.zones) for (const w of z.waves) for (const s of w) expect(() => enemyDef(s.kind)).not.toThrow();
      // Les zones sont dans l'ordre et avant la fin du niveau.
      const ats = st.zones.map((z) => z.at);
      expect([...ats].sort((a, b) => a - b)).toEqual(ats);
      expect(Math.max(...ats)).toBeLessThan(st.length);
    }
  });
  it('les coups ont des durées et des portées valides, et une pose dessinée', () => {
    for (const m of allMoves()) {
      expect(m.startup).toBeGreaterThan(0);
      expect(m.active).toBeGreaterThan(0);
      expect(m.recovery).toBeGreaterThanOrEqual(0);
      expect(m.reach[1]).toBeGreaterThanOrEqual(m.reach[0]);
      expect(ATTACKS[m.pose], `pose ${m.pose}`).toBeDefined();
    }
  });
  it('chaque personnage a une apparence', () => {
    for (const id of HERO_IDS) expect(HERO_LOOKS[id].length).toBeGreaterThanOrEqual(2);
    for (const k of [...Object.keys(ENEMIES), ...Object.keys(BOSSES)]) expect(ENEMY_LOOKS[k], k).toBeDefined();
  });
  it('les poses calculées sont des nombres finis pour tous les états', () => {
    const states: ActorState[] = ['idle', 'walk', 'run', 'jump', 'hurt', 'fall', 'down', 'getup', 'grab', 'grabbed', 'thrown', 'enter', 'dead'];
    const a = createHero('ayo', 0, 0, 0, 3);
    for (const s of states) {
      a.state = s;
      for (const t of [0, 5, 30]) {
        a.t = t;
        const p = poseFor(a, t).pose;
        for (const v of Object.values(p)) expect(Number.isFinite(v)).toBe(true);
      }
    }
    for (const m of allMoves()) {
      const e = createEnemy('voyou', 0, 0, 1, 0);
      startMove(e, m);
      for (let t = 0; t < m.startup + m.active + m.recovery; t += 3) {
        e.moveT = t;
        for (const v of Object.values(poseFor(e, t).pose)) expect(Number.isFinite(v)).toBe(true);
      }
    }
  });
});

describe('décors peints', () => {
  it('chaque niveau a son décor peint au format commun (2400×1014)', async () => {
    const { existsSync, readFileSync } = await import('node:fs');
    for (const st of STAGES) {
      const p = `public/art/${st.key}.jpg`;
      expect(existsSync(p), p).toBe(true);
      // Taille lue dans l'en-tête JPEG (segment SOF).
      const b = readFileSync(p);
      let i = 2;
      let size: [number, number] | null = null;
      while (i < b.length) {
        const marker = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xc3) {
          size = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
          break;
        }
        i += 2 + len;
      }
      expect(size, p).toEqual([2400, 1014]);
    }
  });
});
