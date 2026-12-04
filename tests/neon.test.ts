// HUD en néons de ruelle : tubes sans dégradé ni flou, seuil de vie basse, HUD complet sans allocation de mesure.
import { describe, expect, it } from 'vitest';
import { Hud } from '../src/render/hud';
import { ENCRE, GAZ, ROUGE, SEUIL_VIE_BASSE, bandeau, gazVie, gresille, tubeNeon } from '../src/render/neon';
import { RAGE_MAX } from '../src/sim/heroes';
import { newGame, skipIntro } from './helpers';

/** Faux contexte 2D : compte les appels, relève les couleurs de trait et refuse toute coordonnée invalide. */
const fakeCtx = () => {
  const calls: Record<string, number> = {};
  const strokes: string[] = [];
  let bad = 0;
  const state: Record<string, unknown> = {};
  const ctx = new Proxy(state, {
    get(t, k: string) {
      if (k in t) return t[k];
      return (...args: unknown[]) => {
        calls[k] = (calls[k] ?? 0) + 1;
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) bad++;
        if (k === 'stroke') strokes.push(String(t.strokeStyle));
        if (k === 'measureText') return { width: 40 };
        return undefined;
      };
    },
    set(t, k: string, v) { t[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, strokes, state, bad: () => bad };
};

describe('tube de néon', () => {
  it('éteint : le culot d’encre et le verre, rien d’autre', () => {
    const { ctx, strokes } = fakeCtx();
    tubeNeon(ctx, 10, 20, 100, 6, 0, GAZ.turquoise);
    expect(strokes).toEqual([ENCRE, GAZ.turquoise.eteint]);
  });
  it('allumé : halo, tube et cœur par-dessus ; la vie qui vient de partir reste en rouge', () => {
    const { ctx, strokes } = fakeCtx();
    tubeNeon(ctx, 10, 20, 100, 6, 0.5, GAZ.turquoise, 0.8);
    expect(strokes).toEqual([ENCRE, GAZ.turquoise.eteint, ROUGE, GAZ.turquoise.halo, GAZ.turquoise.tube, GAZ.turquoise.coeur]);
  });
  it('ni dégradé, ni flou, ni coordonnée invalide, même hors bornes', () => {
    for (const ratio of [-1, 0, 0.3, 1, 4]) {
      const { ctx, calls, state, bad } = fakeCtx();
      tubeNeon(ctx, 0, 0, 150, 7, ratio, gazVie(ratio), ratio + 0.2, 0.5);
      bandeau(ctx, 0, 0, 60, 16, ROUGE);
      expect(bad()).toBe(0);
      expect(calls.createLinearGradient ?? 0).toBe(0);
      expect(calls.createRadialGradient ?? 0).toBe(0);
      expect(state.shadowBlur).toBeUndefined();
      expect(state.globalAlpha).toBe(ratio > 0 ? 1 : undefined); // l'opacité est toujours rendue
    }
  });
});

describe('vie basse', () => {
  it('turquoise au-dessus de 30 %, blanc qui grésille en dessous', () => {
    expect(gazVie(1)).toBe(GAZ.turquoise);
    expect(gazVie(SEUIL_VIE_BASSE + 0.01)).toBe(GAZ.turquoise);
    expect(gazVie(SEUIL_VIE_BASSE)).toBe(GAZ.blanc);
    const high = Array.from({ length: 30 }, (_, t) => gresille(0.9, t));
    expect(new Set(high)).toEqual(new Set([1]));
    const low = Array.from({ length: 30 }, (_, t) => gresille(0.1, t));
    expect(new Set(low)).toEqual(new Set([1, 0.5]));
  });
});

describe('HUD', () => {
  it('se dessine en entier sans coordonnée invalide ni dégradé, et ne mesure les noms qu’une fois', () => {
    const g = newGame({ heroes: ['ayo', 'lina'] });
    skipIntro(g);
    const h = g.heroes[0];
    h.rage = RAGE_MAX;
    h.hp = h.maxHp * 0.2;
    h.combo = 9;
    const hud = new Hud();
    const { ctx, calls, bad } = fakeCtx();
    hud.draw(ctx, g, 3, 780);
    const measured = calls.measureText;
    expect(measured).toBe(2); // une étiquette par joueur
    for (let t = 4; t < 40; t++) hud.draw(ctx, g, t, 780);
    expect(calls.measureText).toBe(measured);
    expect(bad()).toBe(0);
    expect(calls.createLinearGradient ?? 0).toBe(0);
    expect(calls.stroke).toBeGreaterThan(40);
  });
});
