import { describe, expect, it } from 'vitest';
import { cadrage, ECRAN, LARGEUR_MAX, PART_GAUCHE, regler } from '../src/render/cadre';
import { VIEW_H, VIEW_W } from '../src/sim/constants';

describe('plein écran', () => {
  it('écran 16:9 : rien ne change (fenêtre de jeu entière, sans marge)', () => {
    const c = cadrage(1280, 720, false);
    expect(c.vw).toBe(VIEW_W);
    expect(c.ox).toBe(0);
    expect(c.cw).toBe(1280);
    expect(c.ch).toBe(720);
  });

  it('téléphone 19,5:9 en paysage : le canevas prend toute la largeur', () => {
    const c = cadrage(844, 390, true);
    expect(c.cw).toBeGreaterThanOrEqual(843);
    expect(c.ch).toBe(390);
    expect(c.vw).toBeGreaterThan(VIEW_W);
    expect(c.vw * c.k).toBeCloseTo(844, 0);
  });

  it('sur tactile, la marge va surtout à droite, sous les boutons', () => {
    const c = cadrage(844, 390, true);
    const marge = c.vw - VIEW_W;
    expect(c.ox).toBeCloseTo(marge * PART_GAUCHE.tactile, 5);
    expect(marge - c.ox).toBeGreaterThan(c.ox);
    const b = cadrage(844, 390, false);
    expect(b.ox).toBeCloseTo(marge / 2, 5);
  });

  it('écran très large : bandes latérales au-delà de la largeur du décor peint', () => {
    const c = cadrage(2400, 720, false);
    expect(c.vw).toBe(LARGEUR_MAX);
    expect(c.cw).toBeLessThan(2400);
    expect(c.ch).toBe(720);
    // Le décor peint (2400 × 1014, haut de 1,02 × 360) couvre toujours la largeur visible.
    expect((2400 / 1014) * VIEW_H * 1.02).toBeGreaterThanOrEqual(LARGEUR_MAX);
  });

  it('écran plus haut que large : la fenêtre de jeu tient en largeur', () => {
    const c = cadrage(390, 844, true);
    expect(c.vw).toBe(VIEW_W);
    expect(c.cw).toBe(390);
  });

  it('la bande visible partagée suit le cadrage', () => {
    regler(cadrage(844, 390, true));
    expect(ECRAN.x0).toBeLessThan(0);
    expect(ECRAN.x0 + ECRAN.w).toBeGreaterThan(VIEW_W);
    regler(cadrage(1280, 720, false));
    expect(ECRAN).toEqual({ x0: -0, w: VIEW_W });
  });
});
