import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Deficiency, contrast, deltaE, hex, type Rgb, simulate } from './support/vision';

const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');
const hud = readFileSync(new URL('../src/render/hud.ts', import.meta.url), 'utf8');
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]);
};
const WHITE = hex('#ffffff');
const CARD = hex('#24152f'); // haut des cartes de héros, le fond sombre le plus clair
const DEFICIENCIES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : lisibilité', () => {
  it('une seule couleur d’action, où le texte blanc tient 4,5:1 sur tout le dégradé', () => {
    for (const t of ['action', 'action-fonce'] as const) expect(contrast(WHITE, token(t)), t).toBeGreaterThanOrEqual(4.5);
    // Plus de bouton principal dans le rouge vif (3,6:1 sous le blanc).
    expect(css).toMatch(/\.b-main \{[^}]*var\(--action\)/);
    expect(css).not.toMatch(/\.b-main \{[^}]*var\(--rouge\)/);
  });
  it('les textes tiennent 4,5:1 sur la nuit, sur l’encre et sur les cartes', () => {
    for (const bg of [token('encre'), token('nuit'), CARD]) {
      for (const fg of ['texte', 'gris', 'or', 'cyan', 'neon', 'rouge'] as const) {
        expect(contrast(token(fg), bg), `${fg}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(hex('#e6dcef'), bg), 'liens discrets de l’accueil').toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('palette : daltonisme (ΔE ≥ 10 dans chaque simulation)', () => {
  const apart = (a: Rgb, b: Rgb, what: string): void => {
    for (const d of DEFICIENCIES) expect(deltaE(simulate(a, d), simulate(b, d)), `${what} en ${d}`).toBeGreaterThanOrEqual(10);
  };
  it('joueur 1 (or) et joueur 2 (cyan), action et sélection', () => {
    apart(token('or'), token('cyan'), 'J1 / J2');
    apart(token('action'), token('cyan'), 'action / focus');
    apart(token('action'), token('or'), 'action / choix');
  });
  it('jauge de vie pleine et jauge de vie basse', () => {
    expect(hud).toContain("ratio > 0.3 ? '#ffd166' : '#ff6b35'");
    apart(hex('#ffd166'), hex('#ff6b35'), 'vie / vie basse');
  });
  it('les boutons tactiles FRAPPE, SAUT et SPÉCIAL', () => {
    apart(hex('#ff5a78'), hex('#50e6f0'), 'FRAPPE / SAUT');
    apart(hex('#ff5a78'), hex('#ffd26e'), 'FRAPPE / SPÉCIAL');
    apart(hex('#50e6f0'), hex('#ffd26e'), 'SAUT / SPÉCIAL');
  });
  it('jamais la couleur seule : rangs en lettres, choix cochés, boutons tactiles nommés', () => {
    expect(css).toContain(".seg-b.on::before { content: '✓ '; }");
    const screens = readFileSync(new URL('../src/ui/screens.ts', import.meta.url), 'utf8');
    expect(screens).toContain("'aria-pressed'");
    const touch = readFileSync(new URL('../src/ui/touch.ts', import.meta.url), 'utf8');
    for (const label of ['FRAPPE', 'SAUT', 'SPÉCIAL', 'RAGE']) expect(touch).toContain(`'${label}'`);
  });
});
