import { DEPTH, FLOOR_TOP, VIEW_H, VIEW_W } from '../sim/constants';
import type { StageDef } from '../sim/stages';
import { ECRAN } from './cadre';
import { Calque } from './calque';

type Look = StageDef['look'];

/** Pseudo-aléatoire stable pour le décor procédural. */
const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const SKY: Record<string, [string, string, string]> = {
  marche: ['#0d0b1f', '#2a1838', '#5a2a3a'],
  port: ['#06141c', '#123040', '#2b4a55'],
  metro: ['#080a1c', '#1a1d44', '#3b2a5e'],
  chantier: ['#0b0a1a', '#251c3a', '#6a3a2a'],
  club: ['#0a0414', '#1c0a2e', '#3a0f4a'],
  toit: ['#04080e', '#0e1e2a', '#16323c'],
};

const skyline = (ctx: CanvasRenderingContext2D, camX: number, par: number, base: number, hMin: number, hMax: number, color: string, win: string, seed: number): void => {
  const off = camX * par;
  const wB = 46;
  const first = Math.floor(off / wB) - 1;
  for (let i = first + Math.floor(ECRAN.x0 / wB) - 1; i < first + (ECRAN.x0 + ECRAN.w) / wB + 3; i++) {
    const h = hMin + hash(i + seed) * (hMax - hMin);
    const w = wB * (0.7 + hash(i * 3 + seed) * 0.5);
    const x = i * wB - off;
    ctx.fillStyle = color;
    ctx.fillRect(x, base - h, w, h + 4);
    // Fenêtres allumées.
    ctx.fillStyle = win;
    for (let wy = base - h + 6; wy < base - 6; wy += 7) {
      for (let wx = x + 4; wx < x + w - 4; wx += 6) {
        if (hash(wx * 0.37 + wy * 1.91 + seed) > 0.72) ctx.fillRect(wx, wy, 2.4, 3);
      }
    }
  }
};

export const drawSky = (ctx: CanvasRenderingContext2D, key: string, look: Look, camX: number, time: number): void => {
  const [a, b, c] = SKY[key] ?? SKY.marche;
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
  g.addColorStop(0, a);
  g.addColorStop(0.6, b);
  g.addColorStop(1, c);
  ctx.fillStyle = g;
  ctx.fillRect(ECRAN.x0, 0, ECRAN.w, FLOOR_TOP + 4);
  // Lune voilée.
  ctx.fillStyle = 'rgba(255,240,220,0.08)';
  ctx.beginPath();
  ctx.arc(480 - camX * 0.02, 60, 40, 0, Math.PI * 2);
  ctx.fill();
  skyline(ctx, camX, 0.12, FLOOR_TOP - 40, 40, 120, '#0c0d1c', 'rgba(255,200,120,0.35)', 3);
  skyline(ctx, camX, 0.3, FLOOR_TOP - 6, 30, 100, '#151327', 'rgba(255,220,150,0.5)', 9);
  // Enseignes au néon.
  for (let i = Math.floor(camX * 0.3 / 140) - 2; i < Math.floor(camX * 0.3 / 140) + 9; i++) {
    if (hash(i * 7) < 0.45) continue;
    const x = i * 140 - camX * 0.3 + 30;
    const y = FLOOR_TOP - 70 - hash(i * 11) * 60;
    const col = hash(i * 5) > 0.5 ? look.neon : look.neon2;
    const on = Math.sin(time * 0.05 + i) > -0.85;
    ctx.save();
    ctx.globalAlpha = on ? 1 : 0.3;
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 34 + hash(i) * 20, 12);
    ctx.restore();
  }
  if (key === 'club') {
    // Faisceaux laser.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const ang = Math.sin(time * 0.02 + i * 1.7) * 0.6;
      ctx.strokeStyle = i % 2 ? 'rgba(255,47,208,0.25)' : 'rgba(45,226,230,0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(320 + (i - 1.5) * 120, 0);
      ctx.lineTo(320 + (i - 1.5) * 120 + Math.sin(ang) * 400, FLOOR_TOP + 40);
      ctx.stroke();
    }
    ctx.restore();
  }
};

/** Décor peint, étalonnage et sol mis à l'échelle de l'écran une fois pour toutes (voir calque.ts). */
const calqueDecor = new Calque();
const calqueSol = new Calque();
const calqueGrade = new Calque();

/** Dessine le décor peint, en parallaxe calée sur la longueur du niveau. */
export const drawPainted = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, camX: number, length: number): void => {
  const h = VIEW_H * 1.02;
  const w = (img.naturalWidth / img.naturalHeight) * h;
  const range = Math.max(0, w - ECRAN.w);
  const t = length > 0 ? Math.min(1, camX / length) : 0.5;
  calqueDecor.poser(ctx, img.src, ECRAN.x0 - range * t, -VIEW_H * 0.02, w, h, (g) => g.drawImage(img, 0, 0, w, h));
};

export const drawFloor = (ctx: CanvasRenderingContext2D, key: string, look: Look, camX: number, time: number, painted: boolean): void => {
  const top = FLOOR_TOP - 8;
  const fh = VIEW_H - top;
  calqueSol.poser(ctx, painted ? 'peint' : `${look.sol}|${look.sol2}`, ECRAN.x0, top, ECRAN.w, fh, (c) => {
    const g = c.createLinearGradient(0, 0, 0, fh);
    g.addColorStop(0, painted ? 'rgba(10,8,16,0.35)' : look.sol);
    g.addColorStop(0.25, painted ? 'rgba(10,8,16,0.55)' : look.sol2);
    g.addColorStop(1, painted ? 'rgba(6,5,10,0.82)' : '#0b0a10');
    c.fillStyle = g;
    c.fillRect(0, 0, ECRAN.w, fh);
  });
  // Lignes de dallage en perspective.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  const step = 80;
  for (let i = Math.floor(camX / step) - 4; i < Math.floor(camX / step) + 14; i++) {
    const x = i * step - camX;
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_TOP);
    ctx.lineTo(x + (x - (ECRAN.x0 + ECRAN.w / 2)) * 0.35, VIEW_H);
    ctx.stroke();
  }
  for (const yy of [0.18, 0.42, 0.72]) {
    const y = FLOOR_TOP + DEPTH * yy + 4;
    ctx.beginPath();
    ctx.moveTo(ECRAN.x0, y);
    ctx.lineTo(ECRAN.x0 + ECRAN.w, y);
    ctx.stroke();
  }
  // Reflets mouillés des néons.
  if (look.pluie || key === 'club' || key === 'metro') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = Math.floor(camX / 220) - 2; i < Math.floor(camX / 220) + 6; i++) {
      const x = i * 220 - camX + 60 + hash(i) * 80;
      const col = hash(i * 3) > 0.5 ? look.neon : look.neon2;
      const rg = ctx.createLinearGradient(0, FLOOR_TOP, 0, FLOOR_TOP + 90);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.07 + Math.sin(time * 0.03 + i) * 0.02;
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(x, FLOOR_TOP + 40, 8 + hash(i * 2) * 10, 44, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Flaques.
  if (look.pluie) {
    ctx.fillStyle = 'rgba(160,200,255,0.06)';
    for (let i = Math.floor(camX / 170) - 1; i < Math.floor(camX / 170) + 6; i++) {
      const x = i * 170 - camX + hash(i * 9) * 90;
      const y = FLOOR_TOP + 14 + hash(i * 4) * (DEPTH - 20);
      ctx.beginPath();
      ctx.ellipse(x, y, 24 + hash(i) * 20, 4 + hash(i * 6) * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
};

/** Éléments du fond de la rue (lampadaires, rambardes...) défilant au rythme du jeu. */
export const drawBackProps = (ctx: CanvasRenderingContext2D, key: string, look: Look, camX: number, time: number): void => {
  const y0 = FLOOR_TOP - 2;
  const every = key === 'metro' ? 150 : 300;
  for (let i = Math.floor(camX / every) - 2; i < Math.floor(camX / every) + 5; i++) {
    const x = i * every - camX + 40;
    if (key === 'metro') {
      // Barres de maintien jaunes.
      ctx.fillStyle = '#12131c';
      ctx.fillRect(x - 3, 40, 6, y0 - 40);
      ctx.fillStyle = '#e8b923';
      ctx.fillRect(x - 2, 40, 4, y0 - 40);
      continue;
    }
    if (key === 'club') {
      // Enceintes.
      ctx.fillStyle = '#0e0b14';
      ctx.fillRect(x - 18, y0 - 70, 36, 70);
      const pulse = 1 + Math.max(0, Math.sin(time * 0.25)) * 0.12;
      ctx.fillStyle = '#26203a';
      ctx.beginPath();
      ctx.arc(x, y0 - 46, 11 * pulse, 0, Math.PI * 2);
      ctx.arc(x, y0 - 18, 8 * pulse, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    // Lampadaire avec halo.
    ctx.fillStyle = '#0d0c12';
    ctx.fillRect(x - 2, y0 - 120, 4, 120);
    ctx.fillRect(x - 2, y0 - 120, 18, 3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createRadialGradient(x + 14, y0 - 114, 1, x + 14, y0 - 114, 70);
    const warm = key === 'toit' ? 'rgba(80,220,255,0.35)' : 'rgba(255,180,90,0.38)';
    lg.addColorStop(0, warm);
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(x - 60, y0 - 190, 150, 160);
    // Cône de lumière au sol.
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = warm;
    ctx.beginPath();
    ctx.moveTo(x + 10, y0 - 112);
    ctx.lineTo(x + 60, y0 + 40);
    ctx.lineTo(x - 30, y0 + 40);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    void look;
  }
  if (key === 'toit' || key === 'chantier') {
    // Rambarde.
    ctx.strokeStyle = 'rgba(20,24,30,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ECRAN.x0, y0 - 26);
    ctx.lineTo(ECRAN.x0 + ECRAN.w, y0 - 26);
    ctx.stroke();
    for (let i = Math.floor(camX / 40) - 4; i < Math.floor(camX / 40) + 22; i++) {
      const x = i * 40 - camX;
      ctx.beginPath();
      ctx.moveTo(x, y0 - 26);
      ctx.lineTo(x, y0);
      ctx.stroke();
    }
  }
};

export interface RainDrop {
  x: number;
  y: number;
  v: number;
}

export const makeRain = (n: number): RainDrop[] =>
  Array.from({ length: n }, (_, i) => ({ x: (hash(i) - 0.15) * VIEW_W * 1.4, y: hash(i * 7) * VIEW_H, v: 7 + hash(i * 3) * 6 }));

export const drawRain = (ctx: CanvasRenderingContext2D, drops: RainDrop[], camDelta: number): void => {
  ctx.strokeStyle = 'rgba(180,210,255,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of drops) {
    d.y += d.v;
    d.x -= 1.6 + camDelta;
    if (d.y > VIEW_H) {
      d.y = -10;
      d.x = ECRAN.x0 + Math.random() * (ECRAN.w + 60);
    }
    if (d.x < ECRAN.x0 - 10) d.x += ECRAN.w + 20;
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 2, d.y - 9);
  }
  ctx.stroke();
};

export const drawGrade = (ctx: CanvasRenderingContext2D, look: Look, flash: number): void => {
  const { x0, w } = ECRAN;
  // Voile coloré puis vignette, réunis dans un seul calque (« source-over » est associatif : même image).
  calqueGrade.poser(ctx, look.brume, x0, 0, w, VIEW_H, (c) => {
    c.fillStyle = look.brume;
    c.fillRect(0, 0, w, VIEW_H);
    const v = c.createRadialGradient(w / 2, VIEW_H / 2, VIEW_H * 0.35, w / 2, VIEW_H / 2, w * 0.62);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.55)');
    c.fillStyle = v;
    c.fillRect(0, 0, w, VIEW_H);
  });
  if (flash > 0) {
    ctx.fillStyle = `rgba(220,240,255,${Math.min(0.7, flash / 10)})`;
    ctx.fillRect(x0, 0, w, VIEW_H);
  }
};
