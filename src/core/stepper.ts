/**
 * Pas fixe de la simulation (1/60 s) à partir du temps réel écoulé (module pur, sans DOM).
 *
 * Sur un appareil trop lent pour tenir 60 pas par seconde, on joue au plus `maxSteps` pas par
 * image et l'on oublie le retard au lieu de l'accumuler : sinon, dès que la cadence remonte,
 * le jeu tournerait en accéléré le temps d'écouler ce retard (spirale de rattrapage).
 */
export const STEP = 1 / 60;

export class FixedStepper {
  private acc = 0;

  constructor(readonly maxSteps = 4) {}

  /** Nombre de pas à jouer pour `dt` secondes réelles écoulées depuis l'image précédente. */
  advance(dt: number): number {
    if (!(dt > 0)) return 0;
    this.acc = Math.min(this.acc + dt, this.maxSteps * STEP);
    const steps = Math.floor(this.acc / STEP + 1e-9);
    this.acc = Math.max(0, this.acc - steps * STEP);
    return steps;
  }

  /** Retard en attente (s), toujours inférieur à un pas une fois `advance` appelé. */
  get pending(): number {
    return this.acc;
  }

  reset(): void {
    this.acc = 0;
  }
}
