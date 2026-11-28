import { describe, expect, it } from 'vitest';
import { drawFigure } from '../src/render/figure';
import { ENEMY_LOOKS, HERO_LOOKS, shade } from '../src/render/looks';
import { ATTACKS, GUARD, lerpPose } from '../src/render/poses';

/** Faux contexte 2D : enregistre les appels et vérifie qu'aucune coordonnée n'est invalide. */
const fakeCtx = () => {
  const calls: string[] = [];
  let bad = 0;
  const handler: ProxyHandler<Record<string, unknown>> = {
    get(t, k: string) {
      if (k in t) return t[k];
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop: () => undefined });
      return (...args: unknown[]) => {
        calls.push(k);
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) bad++;
      };
    },
    set(t, k: string, v) { t[k] = v; return true; },
  };
  const ctx = new Proxy<Record<string, unknown>>({}, handler) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, bad: () => bad };
};

describe('dessin des personnages', () => {
  it('dessine tous les personnages dans toutes les poses sans coordonnée invalide', () => {
    const looks = [...Object.values(HERO_LOOKS).flat(), ...Object.values(ENEMY_LOOKS).flat()];
    for (const lk of looks) {
      for (const ap of Object.values(ATTACKS)) {
        for (const f of [1, -1]) {
          const { ctx, calls, bad } = fakeCtx();
          drawFigure(ctx, lerpPose(GUARD, ap.hit, 0.5), lk, { facing: f, flash: false, rim: '#0ff', weapon: 'barre', alpha: 1, aura: '#f00', time: 3, swing: false });
          expect(calls.length).toBeGreaterThan(30);
          expect(bad()).toBe(0);
        }
      }
    }
  });
  it('assombrit et éclaircit les couleurs', () => {
    expect(shade('#808080', 0.5)).toBe('rgb(64,64,64)');
    expect(shade('#000000', 2)).toBe('rgb(255,255,255)');
  });
});
