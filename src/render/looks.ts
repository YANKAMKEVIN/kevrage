/** Apparence des personnages : palette, coiffure, carrure, accessoires. */

export type Hair = 'tresses' | 'chauve' | 'chignon' | 'casquette' | 'bandana' | 'rase' | 'queue' | 'bonnet' | 'casque' | 'afro' | 'capitaine' | 'kepi';
export type Extra = 'baton' | 'couperet' | 'crochet' | 'matraque' | 'sabre' | 'bouteille' | 'casqueAudio' | 'lunettes' | 'manteau' | 'tablier' | 'gilet' | 'protege' | 'barbe' | 'moustache' | 'masque' | 'masqueBaron' | 'bande' | 'ventre' | 'visiere';

export interface Look {
  skin: string;
  hair: string;
  hairStyle: Hair;
  top: string;
  top2: string;
  pants: string;
  shoes: string;
  /** Couleur des poings (bandes, gants) ; peau si absent. */
  fist?: string;
  /** Manches longues (couleur du haut sur les bras). */
  sleeves: boolean;
  shoulder: number;
  hip: number;
  limb: number;
  extras: Extra[];
}

const L = (o: Partial<Look> & Pick<Look, 'skin' | 'top' | 'pants'>): Look => ({
  hair: '#1a1210', hairStyle: 'rase', top2: '#111', shoes: '#222', sleeves: false, shoulder: 15, hip: 11, limb: 6.4, extras: [], ...o,
});

const SKIN = ['#8a5634', '#6b3f24', '#a86d45', '#5a321c', '#c08a5c'];

export const HERO_LOOKS: Record<string, Look[]> = {
  ayo: [
    L({ skin: SKIN[0], hairStyle: 'tresses', hair: '#1b0f0b', top: '#d7263d', top2: '#f4f1de', pants: '#1d1d2c', shoes: '#f4f1de', fist: '#f4f1de', sleeves: true, shoulder: 13, hip: 11, limb: 5.6, extras: ['bande'] }),
    L({ skin: SKIN[0], hairStyle: 'tresses', hair: '#2a1a14', top: '#2a9d8f', top2: '#f4f1de', pants: '#1d1d2c', shoes: '#f4f1de', fist: '#f4f1de', sleeves: true, shoulder: 13, hip: 11, limb: 5.6, extras: ['bande'] }),
  ],
  bassek: [
    L({ skin: SKIN[3], hairStyle: 'chauve', top: '#3d5a80', top2: '#e8e8e8', pants: '#4a4e57', shoes: '#2b1d14', sleeves: false, shoulder: 19, hip: 13, limb: 8.2, extras: ['barbe', 'gilet', 'protege'] }),
    L({ skin: SKIN[3], hairStyle: 'chauve', top: '#7a3b2e', top2: '#e8e8e8', pants: '#4a4e57', shoes: '#2b1d14', sleeves: false, shoulder: 19, hip: 13, limb: 8.2, extras: ['barbe', 'gilet', 'protege'] }),
  ],
  lina: [
    L({ skin: SKIN[2], hairStyle: 'chignon', hair: '#22140e', top: '#ffc233', top2: '#111', pants: '#141414', shoes: '#ffc233', sleeves: true, shoulder: 13, hip: 11, limb: 5.4, extras: ['baton'] }),
    L({ skin: SKIN[2], hairStyle: 'chignon', hair: '#22140e', top: '#9b5de5', top2: '#111', pants: '#141414', shoes: '#9b5de5', sleeves: true, shoulder: 13, hip: 11, limb: 5.4, extras: ['baton'] }),
  ],
};

export const ENEMY_LOOKS: Record<string, Look[]> = {
  voyou: [
    L({ skin: SKIN[1], hairStyle: 'casquette', hair: '#c1121f', top: '#c1121f', top2: '#222', pants: '#2b4c7e', sleeves: true }),
    L({ skin: SKIN[3], hairStyle: 'bandana', hair: '#386641', top: '#386641', top2: '#111', pants: '#6b5b45' }),
    L({ skin: SKIN[0], hairStyle: 'rase', top: '#5f0f40', top2: '#fb8b24', pants: '#1b1b1b', sleeves: true }),
  ],
  coursiere: [
    L({ skin: SKIN[2], hairStyle: 'queue', hair: '#120c0a', top: '#1b1b1b', top2: '#f9c80e', pants: '#3a3a3a', shoes: '#f9c80e', sleeves: true, shoulder: 12, hip: 10, limb: 5.2, extras: ['visiere'] }),
    L({ skin: SKIN[4], hairStyle: 'queue', hair: '#5c2a14', top: '#0b6e4f', top2: '#f2f2f2', pants: '#2a2a2a', shoes: '#f2f2f2', sleeves: true, shoulder: 12, hip: 10, limb: 5.2, extras: ['visiere'] }),
  ],
  costaud: [
    L({ skin: SKIN[1], hairStyle: 'chauve', top: '#e07a1f', top2: '#333', pants: '#3b3b3b', shoes: '#1a1a1a', shoulder: 20, hip: 15, limb: 9, extras: ['ventre', 'moustache'] }),
    L({ skin: SKIN[3], hairStyle: 'chauve', top: '#556b2f', top2: '#333', pants: '#2f2f2f', shoes: '#1a1a1a', shoulder: 20, hip: 15, limb: 9, extras: ['ventre', 'barbe'] }),
  ],
  lanceur: [
    L({ skin: SKIN[0], hairStyle: 'bonnet', hair: '#3c1642', top: '#3c1642', top2: '#ccc', pants: '#555', sleeves: true, shoulder: 13, limb: 5.6, extras: ['bouteille'] }),
    L({ skin: SKIN[2], hairStyle: 'bonnet', hair: '#14213d', top: '#14213d', top2: '#fca311', pants: '#555', sleeves: true, shoulder: 13, limb: 5.6, extras: ['bouteille'] }),
  ],
  masque: [
    L({ skin: SKIN[1], hairStyle: 'rase', top: '#16161d', top2: '#e63946', pants: '#16161d', shoes: '#e63946', sleeves: true, shoulder: 15, extras: ['masque'] }),
    L({ skin: SKIN[3], hairStyle: 'rase', top: '#16161d', top2: '#ffd60a', pants: '#16161d', shoes: '#ffd60a', sleeves: true, shoulder: 15, extras: ['masque'] }),
  ],
  ndem: [L({ skin: SKIN[3], hairStyle: 'chauve', top: '#d9d4c7', top2: '#8c1c13', pants: '#2c2c2c', shoulder: 21, hip: 16, limb: 9.5, extras: ['tablier', 'ventre', 'moustache', 'couperet'] })],
  rouille: [L({ skin: SKIN[0], hairStyle: 'capitaine', hair: '#e9e9e9', top: '#1d3557', top2: '#e9c46a', pants: '#1b263b', sleeves: true, shoulder: 20, hip: 14, limb: 8.6, extras: ['barbe', 'crochet', 'manteau'] })],
  zap: [
    L({ skin: SKIN[2], hairStyle: 'kepi', hair: '#0f4c5c', top: '#0f4c5c', top2: '#5ef2ff', pants: '#0b2e36', shoes: '#111', sleeves: true, shoulder: 13, hip: 11, limb: 5.6, extras: ['matraque', 'queue' as Extra] }),
    L({ skin: SKIN[2], hairStyle: 'kepi', hair: '#5c0f4c', top: '#5c0f4c', top2: '#ff5ef2', pants: '#360b2e', shoes: '#111', sleeves: true, shoulder: 13, hip: 11, limb: 5.6, extras: ['matraque'] }),
  ],
  golo: [L({ skin: SKIN[1], hairStyle: 'casque', hair: '#ffd166', top: '#ff7b00', top2: '#e8ff59', pants: '#3a4750', shoes: '#2b1d14', shoulder: 23, hip: 17, limb: 10.5, extras: ['ventre', 'barbe'] })],
  vortex: [L({ skin: SKIN[0], hairStyle: 'afro', hair: '#140c08', top: '#c9a227', top2: '#2b0a3d', pants: '#2b0a3d', shoes: '#f5f5f5', sleeves: true, shoulder: 14, hip: 11, limb: 6, extras: ['casqueAudio', 'lunettes'] })],
  kale: [L({ skin: SKIN[3], hairStyle: 'rase', top: '#7b0d1e', top2: '#e5c07b', pants: '#14080b', shoes: '#14080b', sleeves: true, shoulder: 17, hip: 12, limb: 7, extras: ['manteau', 'masqueBaron', 'sabre'] })],
};

export const lookFor = (team: string, kind: string, pal: number): Look => {
  const set = team === 'hero' ? HERO_LOOKS[kind] : ENEMY_LOOKS[kind];
  if (!set) return ENEMY_LOOKS.voyou[0];
  return set[pal % set.length];
};

/** Assombrit / éclaircit une couleur #rrggbb. */
export const shade = (hex: string, f: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number): number => Math.max(0, Math.min(255, Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `rgb(${r},${g},${b})`;
};
