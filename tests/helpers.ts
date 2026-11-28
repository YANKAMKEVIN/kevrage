import { Game, type GameOpts } from '../src/sim/game';
import { emptyIntent, type Intent } from '../src/sim/types';

export const newGame = (o: Partial<GameOpts> = {}): Game =>
  new Game({ mode: 'histoire', stage: 1, heroes: ['ayo'], seed: 1, difficulty: 1, ...o });

export const idle = (): Intent => emptyIntent();
export const press = (k: Partial<Intent>): Intent => ({ ...emptyIntent(), ...k });

/** Avance la simulation de n images avec la même intention. */
export const run = (g: Game, n: number, it: Intent | ((t: number) => Intent) = idle()): void => {
  for (let t = 0; t < n; t++) g.step(g.heroes.map(() => (typeof it === 'function' ? it(t) : it)));
};

/** Sort de l'introduction du niveau. */
export const skipIntro = (g: Game): void => run(g, 95);
