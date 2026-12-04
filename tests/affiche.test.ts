// Habillage « affiche de film de kung-fu » : trame, éclat, vocabulaire, composants proscrits.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GENERIQUE, PALETTE, VERBE, eclatPolygone, installerAffiche, trameSvg } from '../src/ui/affiche';

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const style = read('src/ui/style.css');
const affiche = read('src/ui/affiche.css');
const screens = read('src/ui/screens.ts');

describe('trame de demi-teinte', () => {
  const circles = (svg: string) => [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"\/>/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), r: Number(m[3]) }));
  it('les points grossissent de haut en bas, rangs en quinconce', () => {
    const svg = trameSvg(8, 12, 0.4, 3.6);
    expect(svg).toContain('width="8" height="48"');
    const dots = circles(svg);
    expect(dots).toHaveLength(18); // 6 rangs pairs à 2 demi-points, 6 rangs impairs à 1 point
    const rows = [...new Set(dots.map((d) => d.y))];
    expect(rows).toHaveLength(12);
    for (let j = 1; j < rows.length; j++) {
      const [a, b] = [dots.find((d) => d.y === rows[j - 1])!, dots.find((d) => d.y === rows[j])!];
      expect(b.r).toBeGreaterThan(a.r);
      expect(b.x === 4).not.toBe(a.x === 4);
    }
    expect(dots[0].r).toBe(0.4);
    expect(dots.at(-1)!.r).toBe(3.6);
  });
  it('reste une tuile valide quelles que soient ses dimensions', () => {
    for (const [pas, rangs] of [[6, 1], [12, 5], [10, 20]] as const) {
      const svg = trameSvg(pas, rangs);
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(svg).not.toMatch(/NaN|Infinity/);
      for (const d of circles(svg)) expect(d.y).toBeLessThan((pas / 2) * rangs);
    }
  });
});

describe('éclat d’affiche', () => {
  it('une étoile fermée, tous les sommets dans la boîte', () => {
    const poly = eclatPolygone(14, 0.8);
    const pts = poly.slice('polygon('.length, -1).split(', ').map((p) => p.split(' ').map((v) => parseFloat(v)));
    expect(pts).toHaveLength(28);
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
    expect(pts[0]).toEqual([50, 0]); // une pointe en haut
  });
});

describe('pose de l’habillage', () => {
  it('la trame et l’éclat sont posés une fois en variables CSS', () => {
    const props = new Map<string, string>();
    installerAffiche({ style: { setProperty: (k: string, v: string) => props.set(k, v) } } as unknown as HTMLElement);
    expect(props.get('--trame')).toMatch(/^url\("data:image\/svg\+xml,%3Csvg/);
    expect(props.get('--eclat')).toMatch(/^polygon\(/);
    expect(affiche).toContain('var(--trame)');
    expect(style).toContain('var(--eclat)');
  });
});

describe('les cinq choix de l’affiche', () => {
  it('palette : encre, rouge affiche, néon turquoise, blanc papier', () => {
    expect(PALETTE).toEqual({ encre: '#111318', rouge: '#D7263D', turquoise: '#2EC4B6', papier: '#F4F4F4' });
    for (const [token, value] of [['encre', PALETTE.encre], ['rouge-affiche', PALETTE.rouge], ['turquoise', PALETTE.turquoise], ['papier', PALETTE.papier]]) {
      expect(style).toContain(`--${token}: ${value};`);
    }
  });
  it('lettrage : Bebas Neue, embarquée', () => {
    expect(style).toMatch(/--titre: 'Bebas Neue'/);
    expect(read('src/main.ts')).toContain("import '@fontsource/bebas-neue/400.css';");
  });
  it('vocabulaire : « Cogner » à la place de « Jouer »', () => {
    expect(VERBE).toBe('Cogner');
    expect(screens).toContain('btn(VERBE,');
    expect(screens).not.toMatch(/btn\('Jouer'/);
    expect(GENERIQUE.length).toBeGreaterThanOrEqual(4);
    expect(GENERIQUE[0]).toEqual(['un film de', 'Kevin']);
  });
  it('bouton : un bandeau oblique en deux plaques, sans coin arrondi', () => {
    expect(affiche).toMatch(/\.b::before, \.b::after \{[^}]*skewX\(-12deg\)/);
    expect(affiche).toMatch(/\.b \{[^}]*border-radius: 0/);
    expect(affiche).toMatch(/\.b::before \{[^}]*var\(--plaque\)/);
  });
  it('mouvement : le repérage qui saute, coupé si l’on réduit les animations', () => {
    expect(affiche).toMatch(/\.logo::before \{[^}]*animation: reperage /);
    expect(affiche).toMatch(/@keyframes reperage \{/);
    const reduced = affiche.slice(affiche.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toMatch(/\.logo::before, \.b-principal::before \{ animation: none !important; \}/);
  });
});

describe('composants génériques retirés', () => {
  const css = style + affiche;
  it('plus d’or ni de violet de l’ancien thème', () => {
    for (const old of ['#ffd166', '#ff3d8b', '#2de2e6', '#0b0710', '#160e1f', '#24152f', '#c9b6ff']) expect(css.toLowerCase()).not.toContain(old);
  });
  it('plus de flou plein écran ni de carte arrondie', () => {
    expect(css).not.toContain('backdrop-filter');
    // Seuls les ronds restent ronds (joystick, boutons tactiles) : aucun rayon d’arrondi en pixels.
    expect(css).not.toMatch(/border-radius: [1-9]\d*px/);
  });
  it('le titre n’est plus centré sur l’affiche : il est imprimé sur le papier, calé à gauche', () => {
    expect(affiche).toMatch(/\.titre \{[^}]*background: var\(--papier\)/);
    expect(affiche).not.toMatch(/\.titre-haut \{[^}]*align-items: center/);
  });
});
