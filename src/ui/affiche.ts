/**
 * Habillage « affiche de film de kung-fu » : l'interface est une affiche imprimée en offset.
 * Matière : papier d'affiche et trames de demi-teinte. Forme : le bandeau oblique. Mouvement : le
 * repérage des plaques qui saute. Ce module fabrique les pièces communes (trame, éclat, logo,
 * mentions du générique) ; les couleurs et les formes sont dans `affiche.css`.
 */
import { h } from './dom';

/** Le verbe du jeu, à la place de « Jouer ». */
export const VERBE = 'Cogner';

/** Encre, rouge affiche, néon turquoise, blanc papier : les quatre teintes de l'affiche. */
export const PALETTE = { encre: '#111318', rouge: '#D7263D', turquoise: '#2EC4B6', papier: '#F4F4F4' } as const;

const n2 = (v: number): string => String(Math.round(v * 100) / 100);

/**
 * Trame de demi-teinte : une tuile SVG dont les points grossissent de haut en bas, rangs en quinconce
 * comme une trame à 45°. Sert de masque : la couleur vient du fond de l'élément masqué.
 */
export const trameSvg = (pas = 8, rangs = 12, rMin = 0.4, rMax = 3.6): string => {
  const dy = pas / 2;
  const dots: string[] = [];
  for (let j = 0; j < rangs; j++) {
    const r = n2(rMin + ((rMax - rMin) * j) / Math.max(1, rangs - 1));
    const y = n2(dy * (j + 0.5));
    const xs = j % 2 ? [pas / 2] : [0, pas];
    for (const x of xs) dots.push(`<circle cx="${n2(x)}" cy="${y}" r="${r}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pas}" height="${n2(dy * rangs)}" viewBox="0 0 ${pas} ${n2(dy * rangs)}">${dots.join('')}</svg>`;
};

/** Éclat d'affiche (« nouveau ! ») : étoile à `pointes` pointes, en pourcentages pour `clip-path`. */
export const eclatPolygone = (pointes = 14, creux = 0.8): string => {
  const pts: string[] = [];
  for (let i = 0; i < pointes * 2; i++) {
    const a = (Math.PI * i) / pointes - Math.PI / 2;
    const r = i % 2 ? 50 * creux : 50;
    pts.push(`${n2(50 + r * Math.cos(a))}% ${n2(50 + r * Math.sin(a))}%`);
  }
  return `polygon(${pts.join(', ')})`;
};

/** Pose la trame et l'éclat en variables CSS, une fois pour toutes (rien n'est recalculé ensuite). */
export const installerAffiche = (root: HTMLElement): void => {
  root.style.setProperty('--trame', `url("data:image/svg+xml,${encodeURIComponent(trameSvg())}")`);
  root.style.setProperty('--eclat', eclatPolygone());
};

/** Logo imprimé en deux passes : l'encre et le rouge devant, la plaque turquoise décalée derrière. */
export const logo = (): HTMLElement =>
  h('h1', { class: 'logo', 'data-texte': 'KEVRAGE' }, h('span', { class: 'logo-kev' }, 'KEV'), h('span', { class: 'logo-rage' }, 'RAGE'));

/** Petite mention d'affiche (« … présente », « entracte », « box-office »). */
export const mention = (texte: string, cls = ''): HTMLElement => h('p', { class: `mention ${cls}` }, texte);

/** Éclat collé sur l'affiche, décoratif : deux ou trois lignes courtes. */
export const eclat = (...lignes: string[]): HTMLElement =>
  h('div', { class: 'eclat', 'aria-hidden': 'true' }, ...lignes.map((l, i) => h(i === 0 ? 'b' : 'span', {}, l)));

/** Générique en bas d'affiche : petits mots de liaison, noms en capitales serrées. Décoratif. */
export const GENERIQUE: readonly (readonly [string, string])[] = [
  ['un film de', 'Kevin'],
  ['avec', 'Ayo la Tornade'],
  ['', 'Bassek le Mur'],
  ['et', 'Lina le Fil'],
  ['musique', 'synthétisée'],
];

export const generique = (): HTMLElement =>
  h('p', { class: 'generique', 'aria-hidden': 'true' },
    ...GENERIQUE.map(([petit, nom]) => h('span', {}, petit ? h('small', {}, petit) : null, h('b', {}, nom))));

/** Feuille de papier imprimée qui porte un écran secondaire (réglages, records, commandes). */
export const feuille = (cls: string, ...kids: (Node | string | null | false)[]): HTMLElement =>
  h('div', { class: `feuille ${cls}` }, ...kids);
