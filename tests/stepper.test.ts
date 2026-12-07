import { describe, expect, it } from 'vitest';
import { FixedStepper, STEP } from '../src/core/stepper';

describe('pas fixe de la simulation', () => {
  it('60 pas par seconde à 60 images/s', () => {
    const s = new FixedStepper();
    let n = 0;
    for (let i = 0; i < 60; i++) n += s.advance(1 / 60);
    expect(n).toBe(60);
  });

  it('garde la fraction de pas entre deux images (120 images/s : un pas toutes les deux images)', () => {
    const s = new FixedStepper();
    let n = 0;
    for (let i = 0; i < 120; i++) n += s.advance(1 / 120);
    expect(n).toBe(60);
  });

  it('appareil lent : au plus 4 pas par image, et aucun retard accumulé', () => {
    const s = new FixedStepper(4);
    for (let i = 0; i < 100; i++) expect(s.advance(0.1)).toBe(4);
    expect(s.pending).toBeLessThan(STEP);
    // La cadence remonte : le jeu repart à vitesse normale, pas en accéléré.
    expect(s.advance(1 / 60)).toBe(1);
  });

  it('ignore un temps nul, négatif ou invalide', () => {
    const s = new FixedStepper();
    expect(s.advance(0)).toBe(0);
    expect(s.advance(-1)).toBe(0);
    expect(s.advance(Number.NaN)).toBe(0);
    expect(s.pending).toBe(0);
  });
});
