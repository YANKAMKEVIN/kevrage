import { describe, expect, it } from 'vitest';
import { Calque } from '../src/render/calque';

type Appel = [string, unknown[]];

/** Faux contexte : note les appels, transformation courante fixée. */
const faux = (m: { a: number; b?: number; d: number; e: number; f: number }) => {
  const appels: Appel[] = [];
  const ctx = new Proxy<Record<string, unknown>>(
    { getTransform: () => ({ b: 0, c: 0, ...m }) },
    {
      get(t, k: string) {
        if (k in t) return t[k];
        if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop: () => undefined });
        return (...args: unknown[]) => void appels.push([k, args]);
      },
      set(t, k: string, v) {
        t[k] = v;
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  return { ctx, appels };
};

const toile = () => {
  const interne = faux({ a: 1, d: 1, e: 0, f: 0 });
  const c = { width: 0, height: 0, getContext: () => interne.ctx } as unknown as HTMLCanvasElement;
  return { c, interne };
};

describe('calque pré-rendu', () => {
  it('peint une fois à la taille réelle, puis se pose au pixel près', () => {
    const { c } = toile();
    const calque = new Calque(() => c);
    const { ctx, appels } = faux({ a: 2.5, d: 2.5, e: 10.3, f: 0 });
    let peint = 0;
    for (let i = 0; i < 5; i++) calque.poser(ctx, 'marche', -40, 0, 700, 360, () => peint++);
    expect(peint).toBe(1);
    expect(calque.repeints).toBe(1);
    expect([c.width, c.height]).toEqual([1750, 900]);
    const pose = appels.filter(([k]) => k === 'drawImage').map(([, a]) => a);
    expect(pose).toHaveLength(5);
    expect(pose[0]).toEqual([c, -90, 0]); // 10,3 + 2,5 × (−40) = −89,7 → −90
  });

  it('repeint si le contenu ou la taille à l’écran change', () => {
    const { c } = toile();
    const calque = new Calque(() => c);
    calque.poser(faux({ a: 2, d: 2, e: 0, f: 0 }).ctx, 'a', 0, 0, 100, 100, () => undefined);
    calque.poser(faux({ a: 2, d: 2, e: 0, f: 0 }).ctx, 'b', 0, 0, 100, 100, () => undefined);
    calque.poser(faux({ a: 3, d: 3, e: 0, f: 0 }).ctx, 'b', 0, 0, 100, 100, () => undefined);
    expect(calque.repeints).toBe(3);
  });

  it('sous une transformation tournée ou déformée, peint directement', () => {
    const calque = new Calque(() => {
      throw new Error('aucun canevas attendu');
    });
    const { ctx, appels } = faux({ a: 1, b: 0.2, d: 1, e: 0, f: 0 });
    let peint = 0;
    calque.poser(ctx, 'x', 5, 6, 10, 10, () => peint++);
    expect(peint).toBe(1);
    expect(appels.map(([k]) => k)).toEqual(['save', 'translate', 'restore']);
  });
});
