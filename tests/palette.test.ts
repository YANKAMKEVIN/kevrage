import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Deficiency, contrast, deltaE, hex, type Rgb, simulate } from './support/vision';
import { GAZ, ROUGE, ROUGE_CLAIR, TURQUOISE, gazVie } from '../src/render/neon';

const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');
const affiche = readFileSync(new URL('../src/ui/affiche.css', import.meta.url), 'utf8');
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]);
};
const WHITE = hex('#ffffff');
const DEFICIENCIES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : lisibilité', () => {
  it('une seule couleur d’action (le rouge de l’affiche), où le texte blanc tient 4,5:1', () => {
    for (const t of ['action', 'action-fonce'] as const) expect(contrast(WHITE, token(t)), t).toBeGreaterThanOrEqual(4.5);
    expect(token('action')).toEqual(token('rouge-affiche'));
    expect(affiche).toMatch(/\.b-main::after \{[^}]*var\(--action\)/);
    // Le rouge éclairci ne sert qu'au texte sur fond sombre, jamais de fond à un libellé blanc (3:1 à peine).
    expect(affiche + css).not.toMatch(/background: var\(--rouge\)/);
  });
  it('sur l’encre et sur la nuit, les textes tiennent 4,5:1', () => {
    for (const bg of [token('encre'), token('nuit')]) {
      for (const fg of ['texte', 'gris', 'turquoise', 'rouge', 'papier'] as const) {
        expect(contrast(token(fg), bg), `${fg}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(hex('#8d939e'), bg), 'lien verrouillé du générique').toBeGreaterThanOrEqual(4.5);
    }
  });
  it('sur le papier, l’encre et le rouge foncé tiennent 4,5:1', () => {
    for (const fg of ['encre', 'encre-douce', 'action-fonce', 'action'] as const) {
      expect(contrast(token(fg), token('papier')), `${fg}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(hex('#0b6f66'), token('papier')), 'rang A des records').toBeGreaterThanOrEqual(4.5);
  });
});

describe('palette : daltonisme (ΔE ≥ 10 dans chaque simulation)', () => {
  const apart = (a: Rgb, b: Rgb, what: string): void => {
    for (const d of DEFICIENCIES) expect(deltaE(simulate(a, d), simulate(b, d)), `${what} en ${d}`).toBeGreaterThanOrEqual(10);
  };
  it('joueur 1 (rouge) et joueur 2 (turquoise), action et sélection', () => {
    apart(hex(ROUGE_CLAIR), hex(TURQUOISE), 'J1 / J2');
    apart(token('action'), token('turquoise'), 'action / focus');
    apart(token('action'), token('papier'), 'action / étiquette au repos');
  });
  it('jauge de vie pleine, jauge de vie basse et jauge de rage', () => {
    apart(hex(gazVie(1).tube), hex(gazVie(0.1).tube), 'vie / vie basse');
    apart(hex(gazVie(1).tube), hex(GAZ.rouge.tube), 'vie / rage');
    apart(hex(gazVie(0.1).tube), hex(GAZ.rouge.tube), 'vie basse / rage');
    apart(hex(gazVie(1).tube), hex(ROUGE), 'vie / vie qui vient de partir');
  });
  it('les boutons tactiles FRAPPE, SAUT et SPÉCIAL', () => {
    const bord = (cls: string): Rgb => {
      const m = css.match(new RegExp(`\\.${cls} \\{ --bord: (#[0-9a-fA-F]{6})`));
      if (!m) throw new Error(`anneau introuvable : ${cls}`);
      return hex(m[1]);
    };
    apart(bord('t-attack'), bord('t-jump'), 'FRAPPE / SAUT');
    apart(bord('t-attack'), bord('t-special'), 'FRAPPE / SPÉCIAL');
    apart(bord('t-jump'), bord('t-special'), 'SAUT / SPÉCIAL');
  });
  it('jamais la couleur seule : rangs en lettres, choix cochés, boutons tactiles nommés', () => {
    expect(css).toContain(".seg-b.on::before { content: '✓ '; }");
    const screens = readFileSync(new URL('../src/ui/screens.ts', import.meta.url), 'utf8');
    expect(screens).toContain("'aria-pressed'");
    const touch = readFileSync(new URL('../src/ui/touch.ts', import.meta.url), 'utf8');
    for (const label of ['FRAPPE', 'SAUT', 'SPÉCIAL', 'RAGE']) expect(touch).toContain(`'${label}'`);
  });
});
