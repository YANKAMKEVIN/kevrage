import { describe, expect, it } from 'vitest';
import { ondulation, reflet, REFLET_ALPHA, REFLET_ECRASE, REFLET_HAUTEUR, solMouille } from '../src/render/reflets';
import { STAGES } from '../src/sim/stages';

describe('reflets dans le bitume mouillé', () => {
  it('le sol renvoie les reflets sous la pluie, au club et au métro, pas sur un sol sec', () => {
    expect(solMouille('marche', true)).toBe(true);
    expect(solMouille('club', false)).toBe(true);
    expect(solMouille('metro', false)).toBe(true);
    expect(solMouille('toit', false)).toBe(false);
  });

  it('la plupart des niveaux de l\'histoire ont un sol mouillé', () => {
    const mouilles = STAGES.filter((s) => solMouille(s.key, s.look.pluie)).length;
    expect(mouilles).toBeGreaterThanOrEqual(4);
  });

  it('au sol, le reflet est pâle, écrasé et collé aux pieds', () => {
    const r = reflet(0)!;
    expect(r.alpha).toBeCloseTo(REFLET_ALPHA, 5);
    expect(r.alpha).toBeLessThan(0.5);
    expect(r.ecrase).toBe(REFLET_ECRASE);
    expect(r.dy).toBe(0);
  });

  it('en saut, le reflet s\'éloigne et pâlit, puis disparaît', () => {
    const bas = reflet(20)!;
    const haut = reflet(90)!;
    expect(haut.alpha).toBeLessThan(bas.alpha);
    expect(haut.dy).toBeGreaterThan(bas.dy);
    expect(reflet(REFLET_HAUTEUR)).toBeNull();
    expect(reflet(-5)!.dy).toBe(0);
  });

  it('la flaque ondule doucement, sans déformer le reflet', () => {
    const v = Array.from({ length: 200 }, (_, t) => ondulation(t, 300));
    expect(Math.max(...v.map(Math.abs))).toBeLessThanOrEqual(0.06);
    expect(Math.max(...v) - Math.min(...v)).toBeGreaterThan(0.05);
  });
});
