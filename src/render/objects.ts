import type { Breakable, Hazard, Pickup, Projectile } from '../sim/types';

const OUT = '#120c14';

const box = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string): void => {
  ctx.fillStyle = OUT;
  ctx.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
};

/** sx, sy : position au sol à l'écran. */
export const drawBreakable = (ctx: CanvasRenderingContext2D, b: Breakable, sx: number, sy: number): void => {
  const sh = b.shake > 0 ? Math.sin(b.shake * 2) * 2 : 0;
  const x = sx + sh;
  switch (b.kind) {
    case 'caisse':
      box(ctx, x - 16, sy - 30, 32, 30, '#9c6b3c');
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 16, sy - 30);
      ctx.lineTo(x + 16, sy);
      ctx.moveTo(x + 16, sy - 30);
      ctx.lineTo(x - 16, sy);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x - 16, sy - 30, 32, 4);
      break;
    case 'tonneau':
      box(ctx, x - 13, sy - 34, 26, 34, '#3f6e8c');
      ctx.fillStyle = '#2b4a5e';
      ctx.fillRect(x - 13, sy - 26, 26, 3);
      ctx.fillRect(x - 13, sy - 10, 26, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(x - 9, sy - 34, 4, 34);
      break;
    case 'poubelle':
      box(ctx, x - 11, sy - 30, 22, 30, '#56636b');
      box(ctx, x - 13, sy - 34, 26, 5, '#6b7a83');
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = -6; i <= 6; i += 6) ctx.fillRect(x + i - 1, sy - 26, 2, 22);
      break;
    case 'etal':
      box(ctx, x - 24, sy - 22, 48, 22, '#7a4b2a');
      ctx.fillStyle = '#e09f3e';
      for (let i = -18; i <= 18; i += 9) {
        ctx.beginPath();
        ctx.arc(x + i, sy - 25, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = OUT;
      ctx.fillRect(x - 23, sy - 58, 3, 36);
      ctx.fillRect(x + 20, sy - 58, 3, 36);
      ctx.fillStyle = '#c1121f';
      ctx.beginPath();
      ctx.moveTo(x - 30, sy - 50);
      ctx.lineTo(x + 30, sy - 50);
      ctx.lineTo(x + 26, sy - 60);
      ctx.lineTo(x - 26, sy - 60);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f4f1de';
      for (let i = -24; i < 24; i += 12) ctx.fillRect(x + i, sy - 60, 6, 10);
      break;
  }
};

export const drawPickup = (ctx: CanvasRenderingContext2D, p: Pickup, sx: number, sy: number, time: number): void => {
  const bob = p.z > 0 ? 0 : Math.sin(time * 0.1 + p.id) * 1.5;
  const y = sy - p.z - 6 + bob;
  const x = sx;
  // Halo pour attirer l'œil.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255,220,120,0.12)';
  ctx.beginPath();
  ctx.arc(x, y - 2, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUT;
  switch (p.kind) {
    case 'beignets':
      ctx.fillStyle = '#f4e3c1';
      ctx.fillRect(x - 10, y - 2, 20, 6);
      ctx.fillStyle = '#d98e2b';
      for (const dx of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.arc(x + dx, y - 4 - (dx === 0 ? 3 : 0), 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'brochette':
      ctx.strokeStyle = '#d9c39a';
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 2);
      ctx.lineTo(x + 14, y - 6);
      ctx.stroke();
      ctx.fillStyle = '#8c3b1f';
      for (const dx of [-8, -2, 4, 10]) {
        ctx.fillRect(x + dx - 3, y - 2 - dx * 0.28 - 3, 6, 6);
      }
      break;
    case 'poisson':
      ctx.fillStyle = '#e8e8e8';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b5651d';
      ctx.beginPath();
      ctx.ellipse(x - 1, y - 2, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 10, y - 2);
      ctx.lineTo(x + 16, y - 7);
      ctx.lineTo(x + 16, y + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3a8d3a';
      ctx.fillRect(x - 6, y - 4, 3, 2);
      break;
    case 'billets':
      ctx.fillStyle = '#4caf50';
      ctx.fillRect(x - 9, y - 6, 18, 10);
      ctx.strokeRect(x - 9, y - 6, 18, 10);
      ctx.fillStyle = '#2e7d32';
      ctx.fillRect(x - 3, y - 3, 6, 4);
      break;
    case 'montre':
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(x, y - 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff8e1';
      ctx.beginPath();
      ctx.arc(x, y - 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'rage':
      ctx.fillStyle = '#ff3355';
      ctx.shadowColor = '#ff3355';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(x, y - 14);
      ctx.quadraticCurveTo(x + 10, y - 2, x, y + 4);
      ctx.quadraticCurveTo(x - 10, y - 2, x, y - 14);
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    case 'vie':
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.moveTo(x, y + 4);
      ctx.bezierCurveTo(x - 14, y - 6, x - 6, y - 14, x, y - 6);
      ctx.bezierCurveTo(x + 6, y - 14, x + 14, y - 6, x, y + 4);
      ctx.fill();
      ctx.stroke();
      break;
    case 'barre':
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 16, y + 2);
      ctx.lineTo(x + 16, y - 4);
      ctx.stroke();
      ctx.strokeStyle = '#9aa5b1';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      break;
    case 'batte':
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 2);
      ctx.lineTo(x + 14, y - 4);
      ctx.stroke();
      ctx.strokeStyle = '#b07d4f';
      ctx.lineWidth = 4;
      ctx.stroke();
      break;
    case 'pave':
      ctx.fillStyle = '#7d7d7d';
      ctx.fillRect(x - 6, y - 8, 12, 9);
      ctx.strokeRect(x - 6, y - 8, 12, 9);
      break;
  }
};

export const drawProjectile = (ctx: CanvasRenderingContext2D, p: Projectile, sx: number, sy: number, time: number): void => {
  const y = sy - p.z;
  ctx.save();
  switch (p.def.kind) {
    case 'bouteille':
      ctx.translate(sx, y);
      ctx.rotate(time * 0.4);
      ctx.fillStyle = OUT;
      ctx.fillRect(-4, -8, 8, 16);
      ctx.fillStyle = '#2f7d32';
      ctx.fillRect(-2.6, -6.6, 5.2, 13.2);
      break;
    case 'pave':
      ctx.translate(sx, y);
      ctx.rotate(time * 0.3);
      ctx.fillStyle = '#7d7d7d';
      ctx.fillRect(-6, -5, 12, 10);
      break;
    case 'couteau':
      ctx.fillStyle = '#ddd';
      ctx.fillRect(sx - 8, y - 1, 16, 2);
      break;
    case 'onde': {
      ctx.globalCompositeOperation = 'lighter';
      const r = 10 + Math.sin(time * 0.6) * 2;
      ctx.strokeStyle = 'rgba(200,90,255,0.9)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(sx - Math.sign(p.vx) * i * 7, y, 4 + i, r + i * 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'eclair': {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(sx, y, 1, sx, y, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(94,242,255,0.9)');
      g.addColorStop(1, 'rgba(94,242,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, y, 16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
};

export const drawHazard = (ctx: CanvasRenderingContext2D, h: Hazard, sx: number, sy: number): void => {
  if (h.t < h.warn) {
    const k = h.t / h.warn;
    ctx.save();
    ctx.strokeStyle = `rgba(255,60,60,${0.35 + 0.5 * Math.abs(Math.sin(h.t * 0.3))})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 34, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,60,60,${0.12 * k})`;
    ctx.fill();
    if (h.kind === 'poutre') {
      // La poutre descend du haut de l'écran.
      const y = -40 + (sy - 40) * k * k;
      ctx.fillStyle = OUT;
      ctx.fillRect(sx - 36, y - 2, 72, 14);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(sx - 34, y, 68, 10);
      ctx.fillStyle = '#7f1d14';
      for (let i = -30; i < 34; i += 14) ctx.fillRect(sx + i, y + 2, 6, 6);
    }
    ctx.restore();
  } else if (h.t < h.warn + 18) {
    ctx.save();
    if (h.kind === 'foudre') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(200,240,255,0.95)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      let x = sx;
      ctx.moveTo(x, 0);
      for (let y = 0; y < sy; y += 24) {
        x = sx + Math.sin(y * 13.1 + h.id) * 14;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(sx, sy);
      ctx.stroke();
    } else {
      ctx.fillStyle = OUT;
      ctx.fillRect(sx - 36, sy - 14, 72, 14);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(sx - 34, sy - 12, 68, 10);
    }
    ctx.restore();
  }
};
