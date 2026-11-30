import { describe, expect, it } from 'vitest';
import { CARD_Y, layoutSay } from '../src/render/renderer';
import { VIEW_W } from '../src/sim/constants';
import { HERO_IDS } from '../src/sim/heroes';
import { STAGES } from '../src/sim/stages';
import { cropHeight, PORTRAITS, portraitStyle } from '../src/ui/portraits';

describe('portraits de sélection', () => {
  it('chaque héros a un cadrage qui reste dans l’illustration, en carte haute comme en carte large (mobile)', () => {
    for (const id of HERO_IDS) {
      const c = PORTRAITS[id];
      expect(c, id).toBeDefined();
      for (const ratio of [1.25, 2.4]) {
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(c.x + c.w).toBeLessThanOrEqual(1);
        expect(c.y + cropHeight(c, ratio)).toBeLessThanOrEqual(1);
      }
    }
  });
  it('les cadrages sont distincts et rangés de gauche à droite comme sur l’illustration', () => {
    expect(PORTRAITS.ayo.x).toBeLessThan(PORTRAITS.bassek.x);
    expect(PORTRAITS.bassek.x).toBeLessThan(PORTRAITS.lina.x);
  });
  it('produit des valeurs CSS cohérentes (zoom = 1 / largeur, position en %)', () => {
    const st = portraitStyle({ x: 0.4, y: 0, w: 0.2 }, 1.25);
    expect(st.size).toBe('500.00% auto');
    expect(st.position).toBe('50.00% 0.00%');
  });
});

describe('bulle de réplique', () => {
  const cardTop = CARD_Y - 44;
  it('ne recouvre jamais le bandeau de titre quand il est affiché', () => {
    for (const who of [true, false]) {
      const b = layoutSay(300, who, true);
      expect(b.y + b.h).toBeLessThanOrEqual(cardTop);
      expect(b.y).toBeGreaterThan(40);
    }
  });
  it('reste à sa place habituelle sans bandeau', () => {
    expect(layoutSay(200, true, false).y).toBe(76);
  });
  it('s’élargit avec le texte sans sortir de l’écran', () => {
    const small = layoutSay(100, true, false);
    const big = layoutSay(420, true, false);
    expect(big.w).toBeGreaterThan(small.w);
    const huge = layoutSay(5000, true, false);
    expect(huge.x).toBeGreaterThanOrEqual(0);
    expect(huge.x + huge.w).toBeLessThanOrEqual(VIEW_W);
  });
  it('toutes les répliques de boss tiennent sur une ligne (≈ 7 px par caractère)', () => {
    for (const st of STAGES) expect(st.bossLine.length * 7 + 32, st.bossLine).toBeLessThanOrEqual(VIEW_W - 16);
  });
});
