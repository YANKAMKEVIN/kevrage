import { FLOOR_TOP } from '../sim/constants';
import type { GameEvent } from '../sim/types';

interface Particle {
  kind: 'spark' | 'dust' | 'debris' | 'ring' | 'text' | 'glass' | 'flare';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  text?: string;
  rot: number;
}

const MAX = 260;

/** Effets visuels déclenchés par les événements de la simulation. */
export class Fx {
  parts: Particle[] = [];
  shake = 0;
  flash = 0;
  /** Événement de rage : flash coloré plein écran. */
  rageT = 0;

  private add(p: Omit<Particle, 'rot'>): void {
    if (this.parts.length >= MAX) this.parts.shift();
    this.parts.push({ ...p, rot: Math.random() * 6 });
  }

  /** Convertit les coordonnées monde en écran (x relatif caméra déjà appliqué par l'appelant). */
  feed(events: GameEvent[], camX: number): void {
    for (const e of events) {
      switch (e.type) {
        case 'hit': {
          const sx = e.x - camX;
          const sy = FLOOR_TOP + e.y - e.z;
          const col = e.team === 'hero' ? '#ff4d6d' : '#ffe66d';
          const n = e.heavy ? 14 : 7;
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const v = 2 + Math.random() * (e.heavy ? 6 : 3.5);
            this.add({ kind: 'spark', x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 14, max: 14, size: 2 + Math.random() * 2, color: col });
          }
          this.add({ kind: 'ring', x: sx, y: sy, vx: 0, vy: 0, life: 10, max: 10, size: e.heavy ? 26 : 16, color: '#ffffff' });
          this.add({ kind: 'flare', x: sx, y: sy, vx: 0, vy: 0, life: 6, max: 6, size: e.heavy ? 34 : 22, color: col });
          // Chiffre de dégâts à chaque coup : jaune quand on frappe, rouge quand on encaisse, plus gros si ça fait mal.
          if (e.power > 0) {
            const c = chiffreDegats(e.power, e.team === 'hero', e.heavy);
            this.add({ kind: 'text', x: sx + (Math.random() - 0.5) * 10, y: sy - 22, vx: (Math.random() - 0.5) * 0.6, vy: -1.1, life: 42, max: 42, size: c.taille, color: c.couleur, text: String(e.power) });
          }
          break;
        }
        case 'shake':
          this.shake = Math.max(this.shake, e.power);
          break;
        case 'break': {
          const sx = e.x - camX;
          const sy = FLOOR_TOP + e.y - 14;
          const glass = e.kind === 'verre';
          for (let i = 0; i < (glass ? 10 : 12); i++) {
            const a = -Math.PI * Math.random();
            const v = 2 + Math.random() * 4;
            this.add({
              kind: glass ? 'glass' : 'debris', x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 34, max: 34,
              size: glass ? 2.5 : 3 + Math.random() * 4, color: glass ? '#8fd18f' : e.kind === 'tonneau' ? '#3f6e8c' : e.kind === 'arme' ? '#9aa5b1' : '#9c6b3c',
            });
          }
          break;
        }
        case 'ko':
          if (e.boss) {
            this.flash = 12;
            this.shake = 12;
          }
          break;
        case 'rage':
          this.rageT = 30;
          break;
        case 'pickup':
          this.add({ kind: 'text', x: e.x - camX, y: FLOOR_TOP + e.y - 30, vx: 0, vy: -0.7, life: 45, max: 45, size: 12, color: '#ffd166', text: LABEL[e.kind] ?? '+' });
          break;
        default:
          break;
      }
    }
  }

  dust(sx: number, sy: number): void {
    for (let i = 0; i < 6; i++) {
      this.add({ kind: 'dust', x: sx + (Math.random() - 0.5) * 20, y: sy, vx: (Math.random() - 0.5) * 2, vy: -Math.random(), life: 24, max: 24, size: 4 + Math.random() * 4, color: 'rgba(200,190,180,0.5)' });
    }
  }

  update(): void {
    for (const p of this.parts) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.kind === 'debris' || p.kind === 'glass') {
        p.vy += 0.35;
        p.rot += 0.3;
      } else if (p.kind === 'spark') {
        p.vx *= 0.86;
        p.vy *= 0.86;
      } else if (p.kind === 'dust') {
        p.vx *= 0.92;
        p.size += 0.25;
      }
      p.life--;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.3) this.shake = 0;
    if (this.flash > 0) this.flash--;
    if (this.rageT > 0) this.rageT--;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.parts) {
      const k = p.life / p.max;
      ctx.globalAlpha = Math.min(1, k * 1.4);
      switch (p.kind) {
        case 'spark':
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2);
          ctx.stroke();
          break;
        case 'ring':
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2 * k + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.2 - k), 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'flare': {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          g.addColorStop(0, 'rgba(255,255,255,0.95)');
          g.addColorStop(0.3, p.color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
          // Éclat en étoile.
          ctx.strokeStyle = 'rgba(255,255,255,0.8)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.x - p.size, p.y);
          ctx.lineTo(p.x + p.size, p.y);
          ctx.moveTo(p.x, p.y - p.size * 0.6);
          ctx.lineTo(p.x, p.y + p.size * 0.6);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'dust':
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'debris':
        case 'glass':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
          break;
        case 'text': {
          // Le chiffre jaillit (gonfle puis se pose) les 6 premières images.
          const age = p.max - p.life;
          const pop = age < 6 ? 1 + 0.5 * Math.sin((age / 6) * Math.PI) : 1;
          ctx.font = `900 ${Math.round(p.size * pop)}px "Bebas Neue", Impact, sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#120c14';
          ctx.strokeText(p.text ?? '', p.x, p.y);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text ?? '', p.x, p.y);
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** Taille et couleur d'un chiffre de dégâts : jaune vif quand on frappe, rouge quand on encaisse. */
export function chiffreDegats(power: number, encaisse: boolean, lourd: boolean): { taille: number; couleur: string } {
  const taille = Math.round(Math.min(30, 15 + power * 0.55 + (lourd ? 4 : 0)));
  return { taille, couleur: encaisse ? '#ff4d6d' : lourd ? '#ffd166' : '#fff3a0' };
}

const LABEL: Record<string, string> = {
  beignets: '+20', brochette: '+40', poisson: 'VIE MAX', billets: '+1000', montre: '+3000', rage: 'RAGE !', vie: '1 VIE', barre: 'BARRE', batte: 'BATTE', pave: 'PAVÉ',
};
