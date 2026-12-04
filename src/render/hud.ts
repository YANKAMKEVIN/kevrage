import { VIEW_H, VIEW_W } from '../sim/constants';
import type { Game } from '../sim/game';
import { HEROES, RAGE_MAX } from '../sim/heroes';
import type { Actor, HeroId } from '../sim/types';
import { drawFigure } from './figure';
import { lookFor } from './looks';
import { GUARD } from './poses';

const FONT = '"Bebas Neue", Impact, "Arial Narrow", sans-serif';
const INK = '#120c14';

const text = (ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', stroke = 3): void => {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = stroke;
  ctx.strokeStyle = INK;
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
};

/** Portrait : buste du personnage dans un médaillon. */
export const portrait = (ctx: CanvasRenderingContext2D, team: string, kind: string, pal: number, x: number, y: number, r: number, ring: string): void => {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#1c1626';
  ctx.fill();
  ctx.clip();
  const g = ctx.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, ring);
  g.addColorStop(1, '#1c1626');
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
  const k = r / 15;
  ctx.translate(x, y + 84 * k);
  ctx.scale(k, k);
  drawFigure(ctx, GUARD, lookFor(team, kind, pal), { facing: 1, flash: false, rim: ring, weapon: null, alpha: 1, aura: null, time: 0, swing: false });
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = ring;
  ctx.lineWidth = 2;
  ctx.stroke();
};

const bar = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ratio: number, trail: number, color: string, slant = 6): void => {
  const path = (ww: number): void => {
    ctx.beginPath();
    ctx.moveTo(x + slant, y);
    ctx.lineTo(x + ww + slant, y);
    ctx.lineTo(x + ww, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
  };
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x + slant - 2, y - 2);
  ctx.lineTo(x + w + slant + 2, y - 2);
  ctx.lineTo(x + w + 2, y + h + 2);
  ctx.lineTo(x - 2, y + h + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3b1a24';
  path(w);
  ctx.fill();
  if (trail > ratio) {
    ctx.fillStyle = '#ff4d6d';
    path(w * trail);
    ctx.fill();
  }
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, color);
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  path(w * Math.max(0, ratio));
  ctx.fill();
};

export class Hud {
  private trail = new Map<number, number>();

  draw(ctx: CanvasRenderingContext2D, g: Game, time: number, largeur = VIEW_W): void {
    const W = largeur;
    g.heroes.forEach((h, i) => this.panel(ctx, h, i === 0 ? 10 : W - 220, i, time));
    const boss = g.boss;
    if (boss && boss.state !== 'dead' && (g.phase === 'boss' || g.survival)) this.bossBar(ctx, boss, W);
    if (!g.survival && g.lockAt < 0 && g.phase === 'play' && g.time % 60 < 40 && g.zoneIdx > 0 && g.camX < g.stage.length - 20) {
      text(ctx, 'GO !', W - 70, 170, 34, '#ffd166', 'center', 4);
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(W - 44, 160);
      ctx.lineTo(W - 24, 172);
      ctx.lineTo(W - 44, 184);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
    if (g.survival) text(ctx, `VAGUE ${g.survivalWave}`, W / 2, 26, 22, '#ffffff', 'center');
    else this.progress(ctx, g, W);
  }

  private panel(ctx: CanvasRenderingContext2D, h: Actor, x: number, idx: number, time: number): void {
    const d = HEROES[h.kind as HeroId];
    const ring = idx === 0 ? '#ffd166' : '#2de2e6';
    portrait(ctx, 'hero', h.kind, h.pal, x + 22, 30, 20, ring);
    text(ctx, `${idx + 1}P ${d.name.toUpperCase()}`, x + 48, 20, 16, ring);
    text(ctx, String(h.score).padStart(7, '0'), x + 206, 20, 16, '#ffffff', 'right');
    const ratio = h.hp / h.maxHp;
    const prev = this.trail.get(h.id) ?? ratio;
    const tr = prev > ratio ? prev - 0.006 : ratio;
    this.trail.set(h.id, tr);
    bar(ctx, x + 46, 25, 150, 10, ratio, tr, ratio > 0.3 ? '#ffd166' : '#ff6b35');
    // Jauge de rage en 3 segments (spéciaux à 30, rage à 100).
    const rr = h.rage / RAGE_MAX;
    const full = h.rage >= RAGE_MAX;
    for (let s = 0; s < 3; s++) {
      const segW = 46;
      const sx = x + 46 + s * (segW + 4);
      const fill = Math.max(0, Math.min(1, rr * 3 - s));
      const col = full ? (Math.floor(time / 6) % 2 ? '#ff3355' : '#ffffff') : '#ff3355';
      bar(ctx, sx, 40, segW, 5, fill, 0, col, 3);
    }
    text(ctx, full ? 'RAGE PRÊTE' : 'RAGE', x + 46, 58, 11, full ? '#ff3355' : '#c9b6c9', 'left', 2);
    text(ctx, `×${Math.max(0, h.lives - 1)}`, x + 22, 64, 14, '#ffffff', 'center');
    if (h.weapon) text(ctx, h.weapon.toUpperCase() + (h.weapon !== 'pave' ? ` ${h.weaponUses}` : ''), x + 196, 58, 11, '#9aa5b1', 'right', 2);
    if (h.combo >= 3) {
      const pop = 1 + Math.max(0, (h.comboT - 60) / 10) * 0.3;
      ctx.save();
      ctx.translate(x + 110, 92);
      ctx.scale(pop, pop);
      text(ctx, `${h.combo}`, 0, 0, 30, '#ffe66d', 'right', 4);
      text(ctx, h.combo >= 15 ? 'FURIE !' : h.combo >= 8 ? 'ENCHAÎNEMENT !' : 'COUPS', 6, -2, 13, '#ffffff', 'left', 3);
      ctx.restore();
    }
    if (h.respawn > 0 && h.lives > 0) text(ctx, 'PRÉPARE-TOI…', x + 110, 120, 18, ring, 'center');
    if (h.lives <= 0) text(ctx, 'K.O.', x + 110, 120, 22, '#ff4d6d', 'center');
  }

  private bossBar(ctx: CanvasRenderingContext2D, b: Actor, W: number): void {
    const w = 360;
    const x = (W - w) / 2;
    const y = VIEW_H - 26;
    portrait(ctx, 'enemy', b.kind, b.pal, x - 22, y + 2, 18, '#ff3355');
    text(ctx, b.name.toUpperCase(), x + 6, y - 6, 16, '#ff6b81');
    const ratio = b.hp / b.maxHp;
    const prev = this.trail.get(b.id) ?? ratio;
    const tr = prev > ratio ? prev - 0.004 : ratio;
    this.trail.set(b.id, tr);
    bar(ctx, x, y, w, 10, ratio, tr, b.phase > 0 ? '#ff3355' : '#e63946');
  }

  private progress(ctx: CanvasRenderingContext2D, g: Game, W: number): void {
    const w = 120;
    const x = W / 2 - w / 2;
    const y = 14;
    ctx.fillStyle = 'rgba(18,12,20,0.7)';
    ctx.fillRect(x - 2, y - 2, w + 4, 6);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x, y, w * g.progress, 2);
    ctx.fillStyle = '#ff3355';
    ctx.beginPath();
    ctx.arc(x + w, y + 1, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export { text as hudText };
