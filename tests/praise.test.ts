import { describe, expect, it } from 'vitest';
import { clock, defeatLine, nextReward, performanceLine, rankTip, survivalLine, victoryTitle, WIN_TITLES } from '../src/core/praise';
import { grade, type StageStats } from '../src/sim/game';
import { STAGES } from '../src/sim/stages';

const st = (o: Partial<StageStats>): StageStats => ({ time: 60 * 300, damageTaken: 300, maxCombo: 3, kos: 18, ...o });

describe('victoire', () => {
  it('6 à 8 titres, qui changent d’un niveau et d’une partie à l’autre', () => {
    expect(WIN_TITLES.length).toBeGreaterThanOrEqual(6);
    expect(WIN_TITLES.length).toBeLessThanOrEqual(8);
    const seen = new Set<string>();
    for (const s of STAGES) for (const score of [12000, 25000, 48000]) seen.add(victoryTitle(s.id, score));
    expect(seen.size).toBeGreaterThanOrEqual(6);
    expect(victoryTitle(1, 12000)).not.toBe(victoryTitle(2, 12000));
  });
  it('la phrase nomme la performance la plus marquante', () => {
    const s = STAGES[0];
    const perfect = st({ time: 60 * 60, damageTaken: 10, maxCombo: 20 });
    expect(performanceLine(perfect, s, grade(perfect, s))).toMatch(/^Rang S : 1:00, 20 coups/);
    expect(performanceLine(st({ maxCombo: 14 }), s, 'B')).toBe('Enchaînement de 14 coups : Le Marché de Minuit n’avait jamais vu ça.');
    expect(performanceLine(st({ damageTaken: 42 }), s, 'B')).toBe('Presque intouchable : 42 points de vie perdus, pas plus.');
    expect(performanceLine(st({ damageTaken: 1 }), s, 'B')).toBe('Presque intouchable : 1 point de vie perdu, pas plus.');
    expect(performanceLine(st({ damageTaken: 0 }), s, 'B')).toBe('Intouchable : pas un seul point de vie perdu.');
    expect(performanceLine(st({ time: 60 * 90 }), s, 'B')).toBe('Bouclé en 1:30, sous le temps de référence.');
    expect(performanceLine(st({}), s, 'C')).toBe('18 adversaires au tapis en 5:00.');
  });
  it('la prochaine récompense : niveau débloqué, survie au niveau 4, conseil pour le rang suivant', () => {
    expect(nextReward(STAGES[0], st({}), 'C')).toMatch(/^Débloqué : le niveau 2, Les Docks Rouillés\. Pour le rang B, enchaîne 6 coups/);
    expect(nextReward(STAGES[2], st({}), 'C')).toContain('mode Survie');
    expect(nextReward(STAGES[5], st({}), 'S')).toBe('Le Baron est tombé : l’épilogue t’attend.');
    expect(rankTip(st({ maxCombo: 14, damageTaken: 100 }), STAGES[0], 'B')).toMatch(/perds moins de 60 points/);
    expect(rankTip(st({ maxCombo: 14, damageTaken: 10 }), STAGES[0], 'A')).toMatch(/termine en moins de \d+:\d\d/);
  });
  it('chaque conseil, suivi, fait vraiment gagner un point de rang', () => {
    const s = STAGES[0];
    const base = st({});
    expect(grade(base, s)).toBe('C');
    expect(grade({ ...base, maxCombo: 6 }, s)).not.toBe('C');
  });
});

describe('échec', () => {
  it('court, et il dit pourquoi', () => {
    expect(defeatLine({ stageName: 'Les Docks Rouillés', bossName: 'Capitaine Rouille', bossHpRatio: 0.42, enemiesLeft: 1 }))
      .toBe('Plus de vies face à Capitaine Rouille, à qui il restait 42 % de santé.');
    expect(defeatLine({ stageName: 'Le Marché de Minuit', bossName: null, bossHpRatio: 0, enemiesLeft: 3 }))
      .toBe('Plus de vies dans Le Marché de Minuit : 3 adversaires encore debout.');
    expect(defeatLine({ stageName: 'Le Marché de Minuit', bossName: null, bossHpRatio: 0, enemiesLeft: 1 })).toContain('1 adversaire encore debout');
    expect(defeatLine({ stageName: 'X', bossName: 'B', bossHpRatio: 0.001, enemiesLeft: 0 })).toContain('1 %');
  });
  it('en survie, la vague atteinte est comparée au record', () => {
    expect(survivalLine(4, 0)).toContain('premier record');
    expect(survivalLine(9, 7)).toContain('nouveau record');
    expect(survivalLine(7, 7)).toContain('égales');
    expect(survivalLine(5, 7)).toContain('Encore 3');
  });
  it('affiche les durées en m:ss', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(125.7)).toBe('2:05');
  });
});
