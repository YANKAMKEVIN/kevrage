import { describe, expect, it } from 'vitest';
import { createEnemy, createHero, isVulnerable, startMove } from '../src/sim/actor';
import { applyHit, overlaps, shapeOf } from '../src/sim/combat';
import { HEROES, RAGE_MAX } from '../src/sim/heroes';
import { newGame, press, run, skipIntro } from './helpers';

describe('géométrie des coups', () => {
  const hero = createHero('ayo', 0, 100, 50, 3);
  const jab = HEROES.ayo.combo[0];
  it('touche une cible devant, à la bonne profondeur', () => {
    expect(overlaps(shapeOf(hero, jab), 130, 50, 0, 1)).toBe(true);
  });
  it('rate une cible derrière', () => {
    expect(overlaps(shapeOf(hero, jab), 60, 50, 0, 1)).toBe(false);
  });
  it('rate une cible décalée en profondeur', () => {
    expect(overlaps(shapeOf(hero, jab), 130, 80, 0, 1)).toBe(false);
  });
  it('un coup circulaire touche des deux côtés', () => {
    const sp = HEROES.ayo.spNeutral;
    expect(overlaps(shapeOf(hero, sp), 70, 50, 0, 1)).toBe(true);
    expect(overlaps(shapeOf(hero, sp), 130, 50, 0, 1)).toBe(true);
  });
  it('un balayage bas rate une cible en l’air', () => {
    const low = HEROES.ayo.combo[2];
    expect(overlaps(shapeOf(hero, low), 130, 50, 60, 1)).toBe(false);
  });
});

describe('application des coups', () => {
  it('retire de la vie et fait chanceler', () => {
    const e = createEnemy('voyou', 130, 50, 1, 0);
    const res = applyHit(null, e, 5, 'stagger', 1, 0, 16, 4, { dmgMul: 1, dir: 1, now: 0 });
    expect(res?.damage).toBe(5);
    expect(e.hp).toBe(e.maxHp - 5);
    expect(e.state).toBe('hurt');
  });
  it('un coup lourd projette au sol', () => {
    const e = createEnemy('voyou', 130, 50, 1, 0);
    applyHit(null, e, 10, 'down', 4, 4, 0, 6, { dmgMul: 1, dir: 1, now: 0 });
    expect(e.state).toBe('fall');
    expect(e.vx).toBeGreaterThan(0);
    expect(e.vz).toBeGreaterThan(0);
  });
  it('les costauds encaissent sans broncher grâce à l’armure', () => {
    const e = createEnemy('costaud', 130, 50, 1, 0);
    const r1 = applyHit(null, e, 5, 'stagger', 1, 0, 16, 4, { dmgMul: 1, dir: 1, now: 0 });
    expect(r1?.blocked).toBe(true);
    expect(e.state).toBe('idle');
    applyHit(null, e, 5, 'stagger', 1, 0, 16, 4, { dmgMul: 1, dir: 1, now: 0 });
    applyHit(null, e, 5, 'stagger', 1, 0, 16, 4, { dmgMul: 1, dir: 1, now: 0 });
    expect(e.state).toBe('hurt');
  });
  it('un acteur K.O. n’est plus vulnérable (pas de K.O. compté deux fois)', () => {
    const e = createEnemy('voyou', 130, 50, 1, 0);
    const r = applyHit(null, e, 999, 'stagger', 1, 0, 16, 4, { dmgMul: 1, dir: 1, now: 0 });
    expect(r?.ko).toBe(true);
    expect(isVulnerable(e)).toBe(false);
    expect(applyHit(null, e, 5, 'stagger', 1, 0, 16, 4, { dmgMul: 1, dir: 1, now: 0 })).toBeNull();
  });
  it('l’invulnérabilité des spéciaux protège pendant le coup', () => {
    const h = createHero('lina', 0, 100, 50, 3);
    h.invuln = 0;
    startMove(h, HEROES.lina.spNeutral);
    h.moveT = 5;
    expect(isVulnerable(h)).toBe(false);
  });
});

describe('contrôle du héros dans une partie', () => {
  const setup = () => {
    const g = newGame();
    skipIntro(g);
    const h = g.heroes[0];
    h.invuln = 0;
    return { g, h };
  };
  it('frapper lance le premier coup du combo', () => {
    const { g, h } = setup();
    run(g, 1, press({ attack: true }));
    expect(h.state).toBe('attack');
    expect(h.move?.id).toBe('a1');
  });
  it('le combo s’enchaîne quand les coups touchent', () => {
    const { g, h } = setup();
    const e = createEnemy('voyou', h.x + 30, h.y, 10, 0);
    e.ai = null;
    g.actors.push(e);
    const seen = new Set<string>();
    run(g, 80, (t) => {
      if (h.move) seen.add(h.move.id);
      return press({ attack: t % 3 === 0 });
    });
    expect(seen.has('a2')).toBe(true);
    expect(seen.has('a3')).toBe(true);
  });
  it('un spécial consomme la rage, ou un peu de vie sans rage', () => {
    const { g, h } = setup();
    h.rage = 50;
    run(g, 1, press({ special: true }));
    expect(h.rage).toBe(20);
    run(g, 60);
    h.rage = 0;
    const hp = h.hp;
    run(g, 1, press({ special: true }));
    expect(h.hp).toBe(hp - HEROES.ayo.spNeutral.hpCost!);
  });
  it('la rage ne se déclenche que jauge pleine', () => {
    const { g, h } = setup();
    h.rage = 60;
    run(g, 1, press({ rage: true }));
    expect(h.state).not.toBe('attack');
    h.rage = RAGE_MAX;
    run(g, 1, press({ rage: true }));
    expect(h.move?.id).toBe('aR');
    expect(h.rage).toBe(0);
  });
  it('sauter puis frapper donne un coup sauté', () => {
    const { g, h } = setup();
    run(g, 1, press({ jump: true }));
    expect(h.state).toBe('jump');
    run(g, 4);
    run(g, 1, press({ attack: true }));
    expect(h.move?.id).toBe('aJ');
    run(g, 60);
    expect(h.z).toBe(0);
    expect(['idle', 'walk']).toContain(h.state);
  });
  it('double appui pour courir, puis attaque en course', () => {
    const { g, h } = setup();
    run(g, 2, press({ mx: 1 }));
    run(g, 2, press({}));
    run(g, 3, press({ mx: 1 }));
    expect(h.state).toBe('run');
    run(g, 1, press({ mx: 1, attack: true }));
    expect(h.move?.id).toBe('aD');
  });
  it('marcher contre un ennemi le saisit, frapper le projette', () => {
    const { g, h } = setup();
    const e = createEnemy('voyou', h.x + 22, h.y, 1, 0);
    e.ai = null;
    g.actors.push(e);
    run(g, 3, press({ mx: 1 }));
    expect(h.state).toBe('grab');
    expect(e.state).toBe('grabbed');
    const hp0 = e.hp;
    run(g, 30, (t) => press({ attack: t % 12 === 0 }));
    expect(e.hp).toBeLessThan(hp0);
    run(g, 40, (t) => press({ attack: t % 12 === 0 }));
    expect(['thrown', 'down', 'fall', 'getup', 'idle', 'dead']).toContain(e.state);
  });
});
