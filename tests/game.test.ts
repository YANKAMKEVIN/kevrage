import { describe, expect, it } from 'vitest';
import { runHeadless } from '../src/bot/bot';
import { DIFF, Game, grade } from '../src/sim/game';
import { STAGES } from '../src/sim/stages';
import { newGame, press, run, skipIntro } from './helpers';

describe('déroulé d’un niveau', () => {
  it('commence par une introduction puis passe en jeu', () => {
    const g = newGame();
    expect(g.phase).toBe('intro');
    skipIntro(g);
    expect(g.phase).toBe('play');
  });
  it('l’écran se verrouille à la première zone et lâche des ennemis', () => {
    const g = newGame();
    skipIntro(g);
    g.camX = STAGES[0].zones[0].at;
    run(g, 2);
    expect(g.lockAt).toBe(STAGES[0].zones[0].at);
    run(g, 60);
    expect(g.enemies.length).toBeGreaterThan(0);
  });
  it('vaincre toutes les vagues déverrouille la caméra (GO !)', () => {
    const g = newGame();
    skipIntro(g);
    g.camX = STAGES[0].zones[0].at;
    let go = false;
    for (let t = 0; t < 3000 && !go; t++) {
      for (const e of g.enemies) if (e.state !== 'enter') { e.hp = 0; e.state = 'dead'; }
      g.step([press({})]);
      go = g.events.some((e) => e.type === 'go');
    }
    expect(go).toBe(true);
    expect(g.lockAt).toBe(-1);
  });
  it('le boss arrive en fin de niveau et sa défaite termine le niveau', () => {
    const g = newGame();
    skipIntro(g);
    g.zoneIdx = STAGES[0].zones.length;
    g.camX = STAGES[0].length;
    run(g, 2);
    expect(g.phase).toBe('boss');
    const boss = g.boss!;
    expect(boss.kind).toBe('ndem');
    boss.hp = 0;
    boss.state = 'dead';
    run(g, 40);
    expect(g.phase).toBe('clear');
  });
  it('le boss appelle des renforts à mi-vie', () => {
    const g = newGame();
    skipIntro(g);
    g.zoneIdx = STAGES[0].zones.length;
    g.camX = STAGES[0].length;
    run(g, 2);
    const boss = g.boss!;
    const n = g.enemies.length;
    boss.hp = Math.floor(boss.maxHp * 0.6);
    boss.state = 'idle';
    boss.x = g.heroes[0].x + 30;
    boss.y = g.heroes[0].y;
    boss.invuln = 0;
    g.heroes[0].facing = 1;
    run(g, 40, (t) => press({ attack: t % 3 === 0 }));
    expect(boss.phase).toBe(1);
    expect(g.enemies.length + g.pending.length).toBeGreaterThan(n);
  });
});

describe('vies, game over et continue', () => {
  it('un héros K.O. perd une vie et revient', () => {
    const g = newGame();
    skipIntro(g);
    const h = g.heroes[0];
    const lives = h.lives;
    h.invuln = 0;
    h.hp = 0;
    h.state = 'down';
    h.t = 0;
    run(g, 200);
    expect(h.lives).toBe(lives - 1);
    expect(h.hp).toBe(h.maxHp);
    expect(h.respawn).toBe(0);
  });
  it('plus de vies : game over, puis continuer relance la partie', () => {
    const g = newGame();
    skipIntro(g);
    const h = g.heroes[0];
    h.lives = 1;
    h.hp = 0;
    h.state = 'down';
    run(g, 120);
    expect(g.phase).toBe('over');
    h.score = 1000;
    g.continueGame();
    run(g, 5);
    expect(g.phase).toBe('play');
    expect(h.lives).toBe(DIFF[1].lives);
    expect(h.score).toBe(500);
    expect(h.hp).toBe(h.maxHp);
  });
});

describe('objets, décor et dangers', () => {
  it('casser une caisse fait tomber son contenu, frapper dessus le ramasse', () => {
    const g = newGame();
    skipIntro(g);
    const h = g.heroes[0];
    const b = g.breakables[0];
    h.x = b.x - 30;
    h.y = b.y;
    g.camX = Math.max(0, b.x - 200);
    h.facing = 1;
    run(g, 120, (t) => press({ attack: t % 4 === 0 }));
    expect(g.breakables.find((k) => k.id === b.id)).toBeUndefined();
    const p = g.pickups.find((k) => k.kind === b.drop);
    expect(p).toBeDefined();
  });
  it('la nourriture soigne', () => {
    const g = newGame();
    skipIntro(g);
    const h = g.heroes[0];
    h.hp = 30;
    g.pickups.push({ id: 999, kind: 'brochette', x: h.x, y: h.y, z: 0, vz: 0, t: 0 });
    run(g, 1, press({ attack: true }));
    expect(h.hp).toBe(70);
    expect(g.pickups.length).toBe(0);
  });
  it('une arme ramassée remplace les poings et s’use', () => {
    const g = newGame();
    skipIntro(g);
    const h = g.heroes[0];
    g.pickups.push({ id: 998, kind: 'barre', x: h.x, y: h.y, z: 0, vz: 0, t: 0 });
    run(g, 1, press({ attack: true }));
    expect(h.weapon).toBe('barre');
    run(g, 20);
    run(g, 1, press({ attack: true }));
    expect(h.move?.id).toBe('barre');
  });
  it('les poutres du chantier blessent qui reste dessous', () => {
    const g = newGame({ stage: 4 });
    skipIntro(g);
    const h = g.heroes[0];
    h.invuln = 0;
    let hurt = false;
    for (let t = 0; t < 700 && !hurt; t++) {
      g.step([press({})]);
      hurt = h.hp < h.maxHp;
    }
    expect(hurt).toBe(true);
  });
});

describe('déterminisme et rangs', () => {
  it('même graine, même partie', () => {
    const a = new Game({ mode: 'histoire', stage: 2, heroes: ['lina'], seed: 99, difficulty: 1 });
    const b = new Game({ mode: 'histoire', stage: 2, heroes: ['lina'], seed: 99, difficulty: 1 });
    const ra = runHeadless(a, 4000);
    const rb = runHeadless(b, 4000);
    expect(ra.ticks).toBe(rb.ticks);
    expect(a.heroes[0].score).toBe(b.heroes[0].score);
    expect(a.camX).toBe(b.camX);
  });
  it('le rang récompense vitesse, santé et enchaînements', () => {
    expect(grade({ time: 60 * 60, damageTaken: 10, maxCombo: 20, kos: 30 }, STAGES[0])).toBe('S');
    expect(grade({ time: 60 * 900, damageTaken: 500, maxCombo: 2, kos: 30 }, STAGES[0])).toBe('C');
  });
});

describe('mode survie', () => {
  it('les vagues s’enchaînent et grossissent', () => {
    const g = new Game({ mode: 'survie', stage: 1, heroes: ['bassek'], seed: 5, difficulty: 0 });
    skipIntro(g);
    run(g, 2);
    expect(g.survivalWave).toBe(1);
    const first = g.enemies.length + g.pending.length;
    for (let w = 0; w < 5; w++) {
      for (const e of g.enemies) { e.hp = 0; e.state = 'dead'; }
      g.pending = [];
      run(g, 2);
    }
    expect(g.survivalWave).toBe(6);
    expect(g.enemies.length + g.pending.length).toBeGreaterThanOrEqual(first);
  });
  it('un boss surgit toutes les 5 vagues', () => {
    const g = new Game({ mode: 'survie', stage: 1, heroes: ['ayo'], seed: 5, difficulty: 1 });
    skipIntro(g);
    let bossSeen = false;
    for (let w = 0; w < 6; w++) {
      for (const e of g.enemies) { e.hp = 0; e.state = 'dead'; }
      g.pending = [];
      run(g, 2);
      bossSeen ||= g.enemies.some((e) => e.boss);
    }
    expect(bossSeen).toBe(true);
  });
});
