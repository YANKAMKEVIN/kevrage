import { describe, expect, it } from 'vitest';
import { runHeadless } from '../src/bot/bot';
import { Game } from '../src/sim/game';
import { STAGES } from '../src/sim/stages';
import type { HeroId } from '../src/sim/types';

/** Joue toute l'histoire comme l'appli : vies, score et rage passent d'un niveau à l'autre, avec continues. */
const story = (heroes: HeroId[], seed: number, difficulty: 0 | 1 | 2) => {
  let carry: { lives: number; score: number; rage: number }[] | undefined;
  let continues = 0;
  let ticks = 0;
  for (const st of STAGES) {
    const g = new Game({ mode: 'histoire', stage: st.id, heroes, seed: seed + st.id, difficulty, carry });
    for (;;) {
      const r = runHeadless(g, 60 * 60 * 15);
      ticks += r.ticks;
      if (r.cleared) break;
      if (r.over && continues < 5) {
        continues++;
        g.continueGame();
        continue;
      }
      return { cleared: st.id - 1, continues, ticks, score: 0 };
    }
    carry = g.heroes.map((h) => ({ lives: Math.max(1, h.lives), score: h.score, rage: h.rage }));
  }
  return { cleared: STAGES.length, continues, ticks, score: carry!.reduce((a, c) => a + c.score, 0) };
};

describe('le jeu est finissable de bout en bout par le bot', () => {
  for (const hero of ['ayo', 'bassek', 'lina'] as HeroId[]) {
    it(`${hero} termine les 6 niveaux en Normal`, () => {
      const r = story([hero], 11, 1);
      expect(r.cleared).toBe(6);
      expect(r.score).toBeGreaterThan(50000);
      // Une partie complète doit durer au moins une dizaine de minutes de jeu.
      expect(r.ticks / 60).toBeGreaterThan(600);
    });
  }
  it('à deux joueurs (Ayo et Bassek), en coopération', () => {
    expect(story(['ayo', 'bassek'], 23, 1).cleared).toBe(6);
  });
  it('en Infernal, le bot passe au moins les trois premiers niveaux', () => {
    expect(story(['bassek'], 31, 2).cleared).toBeGreaterThanOrEqual(3);
  });
  it('en Tranquille, sans aucun continue', () => {
    const r = story(['lina'], 7, 0);
    expect(r.cleared).toBe(6);
    expect(r.continues).toBe(0);
  });
});
