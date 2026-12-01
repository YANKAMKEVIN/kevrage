import { describe, expect, it } from 'vitest';
import { enemyNear, guideCompleted, guideLabel, guideStep, HAND_PATH, MOVED_PX, REACH_X } from '../src/core/guide';
import { createEnemy } from '../src/sim/actor';
import { HERO_START_X } from '../src/sim/game';
import { newGame, press, run, skipIntro } from './helpers';

describe('premier geste guidé', () => {
  it('au tout premier niveau, la main montre d’abord le joystick (avancer)', () => {
    const g = newGame();
    expect(g.heroes[0].x).toBe(HERO_START_X);
    expect(guideStep(g, false)).toBe('avancer');
    skipIntro(g);
    expect(guideStep(g, false)).toBe('avancer');
  });
  it('une fois le héros parti, la main se retire jusqu’au premier adversaire', () => {
    const g = newGame();
    skipIntro(g);
    run(g, 30, press({ mx: 1 }));
    expect(g.heroes[0].x - HERO_START_X).toBeGreaterThanOrEqual(MOVED_PX);
    expect(guideStep(g, false)).toBeNull();
  });
  it('un adversaire à portée : la main passe sur FRAPPE, et le premier coup termine le guidage', () => {
    const g = newGame();
    skipIntro(g);
    const h = g.heroes[0];
    const e = createEnemy('voyou', h.x + REACH_X - 20, h.y, 1, 0);
    e.state = 'idle';
    g.actors.push(e);
    expect(enemyNear(g)).toBe(true);
    expect(guideStep(g, false)).toBe('frapper');
    expect(guideCompleted('frapper', false)).toBe(false);
    expect(guideCompleted('avancer', true)).toBe(false);
    expect(guideCompleted('frapper', true)).toBe(true);
    // Trop loin, ou encore en train d'entrer dans l'écran : pas encore frappable.
    e.x = h.x + REACH_X + 40;
    expect(enemyNear(g)).toBe(false);
    e.x = h.x + 40;
    e.state = 'enter';
    expect(enemyNear(g)).toBe(false);
  });
  it('ne revient jamais une fois fait, ni en survie, ni après la fin du niveau', () => {
    expect(guideStep(newGame(), true)).toBeNull();
    expect(guideStep(newGame({ mode: 'survie' }), false)).toBeNull();
    const g = newGame();
    skipIntro(g);
    (g as unknown as { phase: string }).phase = 'clear';
    expect(guideStep(g, false)).toBeNull();
  });
  it('donne une consigne courte, au doigt comme au clavier, et une main dessinée', () => {
    expect(guideLabel('avancer', true)).toMatch(/Glisse/);
    expect(guideLabel('frapper', true)).toContain('FRAPPE');
    expect(guideLabel('avancer', false)).toContain('→');
    expect(guideLabel('frapper', false)).toMatch(/J ou X/);
    expect(guideLabel(null, true)).toBe('');
    expect(HAND_PATH.startsWith('M')).toBe(true);
  });
});
