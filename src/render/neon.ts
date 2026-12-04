/**
 * HUD « néons de ruelle » et bandeaux d'affiche, dessinés sur le canvas du jeu.
 * Un tube de néon = un culot d'encre, un halo, le tube allumé et son cœur blanc : quatre traits à bouts
 * ronds, sans dégradé ni flou (rien n'est alloué par image, les couleurs sont des constantes).
 */

export const ENCRE = '#111318';
export const ROUGE = '#D7263D';
export const TURQUOISE = '#2EC4B6';
export const PAPIER = '#F4F4F4';
/** Rouge éclairci pour les petits textes sur fond sombre (4,5:1 au moins sur l'encre). */
export const ROUGE_CLAIR = '#ff5468';

export interface Gaz {
  /** Couleur du tube allumé. */
  readonly tube: string;
  /** Halo autour du tube, translucide. */
  readonly halo: string;
  /** Cœur du tube, presque blanc. */
  readonly coeur: string;
  /** Verre éteint, à peine teinté. */
  readonly eteint: string;
}

export const GAZ = {
  turquoise: { tube: TURQUOISE, halo: 'rgba(46,196,182,0.3)', coeur: '#d9fffb', eteint: 'rgba(46,196,182,0.2)' },
  rouge: { tube: '#ff3b55', halo: 'rgba(215,38,61,0.38)', coeur: '#ffe1e5', eteint: 'rgba(215,38,61,0.28)' },
  blanc: { tube: PAPIER, halo: 'rgba(244,244,244,0.32)', coeur: '#ffffff', eteint: 'rgba(244,244,244,0.2)' },
} as const satisfies Record<string, Gaz>;

/** Vie : néon turquoise ; sous 30 %, le tube vire au blanc et grésille. */
export const SEUIL_VIE_BASSE = 0.3;
export const gazVie = (ratio: number): Gaz => (ratio > SEUIL_VIE_BASSE ? GAZ.turquoise : GAZ.blanc);
/** Un néon qui lâche : une image sur trois, il faiblit. */
export const gresille = (ratio: number, time: number): number => (ratio > SEUIL_VIE_BASSE || Math.floor(time / 5) % 3 ? 1 : 0.5);

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

const trait = (ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, w: number, couleur: string): void => {
  ctx.lineWidth = w;
  ctx.strokeStyle = couleur;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
};

/**
 * Tube de néon horizontal de (x, y) à (x + w, y), d'épaisseur h, allumé sur `ratio` de sa longueur.
 * `traine` (≥ ratio) laisse voir en rouge la vie qui vient de partir ; `force` (0–1) fait grésiller.
 */
export const tubeNeon = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ratio: number, gaz: Gaz, traine = 0, force = 1): void => {
  const r = h / 2;
  const x0 = x + r;
  const x1 = x + w - r;
  const len = x1 - x0;
  const k = clamp01(ratio);
  ctx.lineCap = 'round';
  trait(ctx, x0, x1, y, h + 4, ENCRE);
  trait(ctx, x0, x1, y, h, gaz.eteint);
  const t = clamp01(traine);
  if (t > k) trait(ctx, x0 + len * k, x0 + len * t, y, h, ROUGE);
  if (k > 0) {
    const xe = x0 + len * k;
    ctx.globalAlpha = force;
    trait(ctx, x0, xe, y, h + 7, gaz.halo);
    trait(ctx, x0, xe, y, h, gaz.tube);
    trait(ctx, x0, xe, y - h * 0.12, Math.max(1, h * 0.3), gaz.coeur);
    ctx.globalAlpha = 1;
  }
  ctx.lineCap = 'butt';
};

const biais = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pente: number): void => {
  ctx.beginPath();
  ctx.moveTo(x + pente, y);
  ctx.lineTo(x + w + pente, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
};

/** Bandeau oblique imprimé en deux passes : la seconde plaque décalée, puis la couleur. */
export const bandeau = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fond: string, plaque: string = ENCRE, pente = h * 0.3): void => {
  ctx.fillStyle = plaque;
  biais(ctx, x + 2, y + 2, w, h, pente);
  ctx.fill();
  ctx.fillStyle = fond;
  biais(ctx, x, y, w, h, pente);
  ctx.fill();
};

/** Tracé d'un cadre en biais (portrait du HUD) : laisse le chemin ouvert pour remplir, découper ou cerner. */
export const cadreBiais = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pente: number): void => biais(ctx, x, y, w, h, pente);
