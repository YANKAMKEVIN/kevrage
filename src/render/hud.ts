import { VIEW_H, VIEW_W } from '../sim/constants';
import type { Game } from '../sim/game';
import { HEROES, RAGE_MAX } from '../sim/heroes';
import type { Actor, HeroId } from '../sim/types';
import { drawFigure } from './figure';
import { lookFor } from './looks';
import { GUARD } from './poses';
import { ENCRE, GAZ, PAPIER, ROUGE, ROUGE_CLAIR, TURQUOISE, bandeau, cadreBiais, gazVie, gresille, tubeNeon } from './neon';

const FONT = '"Bebas Neue", Impact, "Arial Narrow", sans-serif';
const INK = ENCRE;

const text = (ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', stroke = 3): void => {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  if (stroke > 0) {
    ctx.lineWidth = stroke;
    ctx.strokeStyle = INK;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
};

/** Portrait : buste du personnage dans une vignette en biais, cernée d'encre et d'un filet de couleur. */
export const portrait = (ctx: CanvasRenderingContext2D, team: string, kind: string, pal: number, x: number, y: number, r: number, ring: string): void => {
  const pente = r * 0.35;
  const left = x - r - pente / 2;
  ctx.save();
  cadreBiais(ctx, left, y - r, r * 2, r * 2, pente);
  ctx.fillStyle = '#1b1e26';
  ctx.fill();
  ctx.clip();
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = ring;
  ctx.fillRect(x - r * 1.4, y - r, r * 2.8, r * 0.9);
  ctx.globalAlpha = 1;
  const k = r / 15;
  ctx.translate(x, y + 84 * k);
  ctx.scale(k, k);
  drawFigure(ctx, GUARD, lookFor(team, kind, pal), { facing: 1, flash: false, rim: ring, weapon: null, alpha: 1, aura: null, time: 0, swing: false });
  ctx.restore();
  ctx.lineJoin = 'miter';
  cadreBiais(ctx, left, y - r, r * 2, r * 2, pente);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = ring;
  ctx.lineWidth = 2;
  ctx.stroke();
};

/** Étiquette en bandeau oblique : texte plein, sans contour, sur sa plaque de couleur. Renvoie sa largeur. */
const label = (ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, fond: string, encre: string, plaque: string = INK, largeur = -1): number => {
  ctx.font = `${size}px ${FONT}`;
  const w = largeur >= 0 ? largeur : ctx.measureText(s).width + 12;
  const h = size + 2;
  bandeau(ctx, x, y - h + 2, w, h, fond, plaque);
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = encre;
  ctx.fillText(s, x + 8, y);
  return w;
};

/** Nom affiché d'un combattant et largeur de son étiquette, calculés une fois par combattant. */
interface Tag { name: string; w: number }

export class Hud {
  private trail = new Map<number, number>();
  private tags = new WeakMap<Actor, Tag>();

  /** Étiquette de nom : le texte et sa largeur ne sont mesurés qu'à la première image. */
  private tag(ctx: CanvasRenderingContext2D, a: Actor, make: () => string, x: number, y: number, fond: string, encre: string, plaque: string): void {
    let t = this.tags.get(a);
    if (!t) {
      t = { name: make(), w: -1 };
      this.tags.set(a, t);
    }
    t.w = label(ctx, t.name, x, y, 15, fond, encre, plaque, t.w);
  }

  draw(ctx: CanvasRenderingContext2D, g: Game, time: number, largeur = VIEW_W): void {
    const W = largeur;
    g.heroes.forEach((h, i) => this.panel(ctx, h, i === 0 ? 10 : W - 220, i, time));
    const boss = g.boss;
    if (boss && boss.state !== 'dead' && (g.phase === 'boss' || g.survival)) this.bossBar(ctx, boss, W);
    if (!g.survival && g.lockAt < 0 && g.phase === 'play' && g.time % 60 < 40 && g.zoneIdx > 0 && g.camX < g.stage.length - 20) {
      // « GO ! » : un bandeau rouge qui pointe vers la suite.
      bandeau(ctx, W - 104, 150, 62, 30, ROUGE, TURQUOISE, 9);
      ctx.fillStyle = ROUGE;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      ctx.moveTo(W - 36, 146);
      ctx.lineTo(W - 12, 165);
      ctx.lineTo(W - 36, 184);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      text(ctx, 'GO !', W - 70, 175, 26, PAPIER, 'center', 3);
    }
    if (g.survival) label(ctx, `VAGUE ${g.survivalWave}`, W / 2 - 34, 28, 20, ROUGE, PAPIER, TURQUOISE);
    else this.progress(ctx, g, W);
  }

  private panel(ctx: CanvasRenderingContext2D, h: Actor, x: number, idx: number, time: number): void {
    const d = HEROES[h.kind as HeroId];
    // Joueur 1 : plaque rouge ; joueur 2 : plaque turquoise (et le numéro, jamais la couleur seule).
    const ring = idx === 0 ? ROUGE_CLAIR : TURQUOISE;
    portrait(ctx, 'hero', h.kind, h.pal, x + 22, 30, 20, ring);
    this.tag(ctx, h, () => `${idx + 1}P ${d.name.toUpperCase()}`, x + 48, 21, idx === 0 ? ROUGE : TURQUOISE, idx === 0 ? PAPIER : INK, idx === 0 ? INK : PAPIER);
    text(ctx, String(h.score).padStart(7, '0'), x + 206, 21, 16, PAPIER, 'right');
    const ratio = h.hp / h.maxHp;
    const prev = this.trail.get(h.id) ?? ratio;
    const tr = prev > ratio ? prev - 0.006 : ratio;
    this.trail.set(h.id, tr);
    tubeNeon(ctx, x + 48, 32, 156, 7, ratio, gazVie(ratio), tr, gresille(ratio, time));
    // Jauge de rage : trois tubes rouges (spéciaux à 30, rage à 100) ; pleine, elle clignote au blanc.
    const rr = h.rage / RAGE_MAX;
    const full = h.rage >= RAGE_MAX;
    const gaz = full && Math.floor(time / 6) % 2 ? GAZ.blanc : GAZ.rouge;
    for (let s = 0; s < 3; s++) tubeNeon(ctx, x + 46 + s * 51, 44, 48, 4, rr * 3 - s, gaz);
    text(ctx, full ? 'RAGE PRÊTE' : 'RAGE', x + 46, 60, 11, full ? ROUGE_CLAIR : '#b4bac4', 'left', 2);
    text(ctx, `×${Math.max(0, h.lives - 1)}`, x + 22, 66, 14, PAPIER, 'center');
    if (h.weapon) text(ctx, h.weapon.toUpperCase() + (h.weapon !== 'pave' ? ` ${h.weaponUses}` : ''), x + 200, 60, 11, '#b4bac4', 'right', 2);
    if (h.combo >= 3) {
      const pop = 1 + Math.max(0, (h.comboT - 60) / 10) * 0.3;
      ctx.save();
      ctx.translate(x + 110, 94);
      ctx.scale(pop, pop);
      text(ctx, `${h.combo}`, 0, 0, 30, PAPIER, 'right', 4);
      text(ctx, h.combo >= 15 ? 'FURIE !' : h.combo >= 8 ? 'ENCHAÎNEMENT !' : 'COUPS', 6, -2, 13, ROUGE_CLAIR, 'left', 3);
      ctx.restore();
    }
    if (h.respawn > 0 && h.lives > 0) text(ctx, 'PRÉPARE-TOI…', x + 110, 122, 18, ring, 'center');
    if (h.lives <= 0) text(ctx, 'K.O.', x + 110, 122, 22, ROUGE_CLAIR, 'center');
  }

  private bossBar(ctx: CanvasRenderingContext2D, b: Actor, W: number): void {
    const w = 360;
    const x = (W - w) / 2;
    const y = VIEW_H - 22;
    portrait(ctx, 'enemy', b.kind, b.pal, x - 24, y - 2, 18, ROUGE_CLAIR);
    this.tag(ctx, b, () => b.name.toUpperCase(), x + 2, y - 9, b.phase > 0 ? ROUGE : PAPIER, b.phase > 0 ? PAPIER : INK, b.phase > 0 ? INK : ROUGE);
    const ratio = b.hp / b.maxHp;
    const prev = this.trail.get(b.id) ?? ratio;
    const tr = prev > ratio ? prev - 0.004 : ratio;
    this.trail.set(b.id, tr);
    tubeNeon(ctx, x, y, w, 8, ratio, GAZ.rouge, tr);
  }

  /** Avancée dans le niveau : un fil de néon turquoise, la sortie en rouge. */
  private progress(ctx: CanvasRenderingContext2D, g: Game, W: number): void {
    const w = 120;
    const x = W / 2 - w / 2;
    const y = 15;
    tubeNeon(ctx, x, y, w, 3, g.progress, GAZ.turquoise);
    ctx.fillStyle = INK;
    ctx.fillRect(x + w + 1, y - 5, 7, 10);
    ctx.fillStyle = ROUGE;
    ctx.fillRect(x + w + 2, y - 4, 5, 8);
  }
}

export { text as hudText };
