import type { Look } from './looks';
import { shade } from './looks';
import type { Pose } from './poses';

/** Dimensions du squelette (échelle 1, hauteur totale ≈ 86 px). */
const LEG = 21;
const SHIN = 21;
const TORSO = 28;
const ARM = 15;
const FORE = 15;
const HEAD = 9.6;
const OUT = '#120c14';

type V = { x: number; y: number };

export interface FigureOpts {
  facing: number;
  flash: boolean;
  rim: string;
  weapon: string | null;
  alpha: number;
  aura: string | null;
  time: number;
  /** Arme tenue pendant un coup (barre) : affichée même sans objet. */
  swing: boolean;
}

const dir = (a: number, f: number): V => ({ x: Math.sin(a) * f, y: Math.cos(a) });
const add = (p: V, d: V, len: number): V => ({ x: p.x + d.x * len, y: p.y + d.y * len });

interface Skel {
  pelvis: V;
  neck: V;
  head: V;
  shF: V;
  shB: V;
  elF: V;
  elB: V;
  haF: V;
  haB: V;
  hipF: V;
  hipB: V;
  knF: V;
  knB: V;
  ftF: V;
  ftB: V;
}

const rotateAround = (p: V, c: V, a: number): V => {
  const s = Math.sin(a);
  const co = Math.cos(a);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * co - dy * s, y: c.y + dx * s + dy * co };
};

const skeleton = (p: Pose, f: number, lk: Look): Skel => {
  const pelvis = { x: p.hx * f, y: -(LEG + SHIN) + p.hy };
  const up = { x: Math.sin(p.lean) * f, y: -Math.cos(p.lean) };
  const neck = add(pelvis, up, TORSO);
  const head = add(neck, up, HEAD + 2);
  head.x += Math.sin(p.head) * f * 2;
  const sw = lk.shoulder * 0.25;
  const shF = { x: neck.x + sw * f * 0.3, y: neck.y + 3 };
  const shB = { x: neck.x - sw * f * 0.3, y: neck.y + 3 };
  const elF = add(shF, dir(p.sF, f), ARM);
  const haF = add(elF, dir(p.sF + p.eF, f), FORE);
  const elB = add(shB, dir(p.sB, f), ARM);
  const haB = add(elB, dir(p.sB + p.eB, f), FORE);
  const hipF = { x: pelvis.x + 2 * f, y: pelvis.y };
  const hipB = { x: pelvis.x - 2 * f, y: pelvis.y };
  const knF = add(hipF, dir(p.hF, f), LEG);
  const ftF = add(knF, dir(p.hF - p.kF, f), SHIN);
  const knB = add(hipB, dir(p.hB, f), LEG);
  const ftB = add(knB, dir(p.hB - p.kB, f), SHIN);
  const s: Skel = { pelvis, neck, head, shF, shB, elF, elB, haF, haB, hipF, hipB, knF, knB, ftF, ftB };
  if (p.rot !== 0) {
    const r = p.rot * f;
    for (const k of Object.keys(s) as (keyof Skel)[]) s[k] = rotateAround(s[k], pelvis, r);
  }
  return s;
};

const seg = (ctx: CanvasRenderingContext2D, a: V, b: V, w: number, color: string): void => {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
};

const dot = (ctx: CanvasRenderingContext2D, p: V, r: number, color: string): void => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
};

const torsoPath = (ctx: CanvasRenderingContext2D, s: Skel, lk: Look, f: number, grow: number): void => {
  const nx = s.neck.x - s.pelvis.x;
  const ny = s.neck.y - s.pelvis.y;
  const len = Math.hypot(nx, ny) || 1;
  const px = (-ny / len) * f;
  const py = (nx / len) * f;
  const sh = lk.shoulder * 0.66 + grow;
  const hp = lk.hip * 0.62 + grow;
  const belly = lk.extras.includes('ventre') ? 5 : 0;
  ctx.beginPath();
  ctx.moveTo(s.neck.x + px * sh, s.neck.y + py * sh);
  ctx.quadraticCurveTo(
    (s.neck.x + s.pelvis.x) / 2 + px * (sh + 2 + belly), (s.neck.y + s.pelvis.y) / 2 + py * (sh + belly),
    s.pelvis.x + px * hp, s.pelvis.y + py * hp + 2,
  );
  ctx.lineTo(s.pelvis.x - px * hp, s.pelvis.y - py * hp + 2);
  ctx.quadraticCurveTo(
    (s.neck.x + s.pelvis.x) / 2 - px * (sh - 1), (s.neck.y + s.pelvis.y) / 2 - py * sh,
    s.neck.x - px * sh, s.neck.y - py * sh,
  );
  ctx.closePath();
};

/** Dessine un personnage en silhouette cernée, ombrée et éclairée en contre-jour. */
export const drawFigure = (ctx: CanvasRenderingContext2D, pose: Pose, lk: Look, o: FigureOpts): void => {
  const f = o.facing;
  const s = skeleton(pose, f, lk);
  const W = lk.limb * 1.38;
  ctx.save();
  ctx.globalAlpha = o.alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (o.aura) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(s.pelvis.x, s.pelvis.y - 10, 4, s.pelvis.x, s.pelvis.y - 10, 60);
    g.addColorStop(0, o.aura);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(s.pelvis.x - 60, s.pelvis.y - 70, 120, 140);
    ctx.restore();
  }

  const fl = o.flash;
  const C = (c: string, k = 1): string => (fl ? '#ffffff' : k === 1 ? c : shade(c, k));
  const armColor = lk.sleeves ? lk.top : lk.skin;
  const staff = lk.extras.includes('baton');

  // 1) Silhouette d'encre (contour global).
  const outline = (): void => {
    const g = 3.2;
    seg(ctx, s.hipB, s.knB, W + 1.5 + g, OUT);
    seg(ctx, s.knB, s.ftB, W + 0.5 + g, OUT);
    seg(ctx, s.shB, s.elB, W + g, OUT);
    seg(ctx, s.elB, s.haB, W - 0.5 + g, OUT);
    seg(ctx, s.hipF, s.knF, W + 1.5 + g, OUT);
    seg(ctx, s.knF, s.ftF, W + 0.5 + g, OUT);
    ctx.fillStyle = OUT;
    torsoPath(ctx, s, lk, f, 1.6);
    ctx.fill();
    dot(ctx, s.head, HEAD + 1.6, OUT);
    seg(ctx, s.shF, s.elF, W + g, OUT);
    seg(ctx, s.elF, s.haF, W - 0.5 + g, OUT);
    dot(ctx, s.haF, W * 0.62 + 1.6, OUT);
    dot(ctx, s.haB, W * 0.62 + 1.6, OUT);
    shoe(ctx, s.ftB, f, OUT, 1.6);
    shoe(ctx, s.ftF, f, OUT, 1.6);
  };
  outline();

  // 2) Membres arrière (plus sombres).
  seg(ctx, s.hipB, s.knB, W + 1.5, C(lk.pants, 0.7));
  seg(ctx, s.knB, s.ftB, W + 0.5, C(lk.pants, 0.7));
  shoe(ctx, s.ftB, f, C(lk.shoes, 0.7), 0);
  seg(ctx, s.shB, s.elB, W, C(armColor, 0.7));
  seg(ctx, s.elB, s.haB, W - 0.5, C(lk.skin, 0.7));
  if (lk.extras.includes('crochet')) {
    hook(ctx, s.haB, f);
  } else {
    dot(ctx, s.haB, W * 0.62, C(lk.fist ?? lk.skin, 0.7));
  }

  // 3) Jambe avant, torse.
  seg(ctx, s.hipF, s.knF, W + 1.5, C(lk.pants));
  seg(ctx, s.knF, s.ftF, W + 0.5, C(lk.pants));
  shoe(ctx, s.ftF, f, C(lk.shoes), 0);
  if (lk.extras.includes('manteau')) coatTail(ctx, s, f, C(lk.top, 0.8));
  ctx.fillStyle = C(lk.top);
  torsoPath(ctx, s, lk, f, 0);
  ctx.fill();
  torsoDetails(ctx, s, lk, f, fl);

  // 4) Tête.
  drawHead(ctx, s, lk, f, fl, pose);

  // 5) Bras avant + armes.
  seg(ctx, s.shF, s.elF, W, C(armColor));
  seg(ctx, s.elF, s.haF, W - 0.5, C(lk.sleeves && !lk.extras.includes('bande') ? lk.top : lk.skin));
  if (!fl) {
    ctx.globalAlpha = o.alpha * 0.22;
    seg(ctx, off(s.hipF, f), off(s.knF, f), W * 0.35, '#ffffff');
    seg(ctx, off(s.shF, f), off(s.elF, f), W * 0.3, '#ffffff');
    ctx.globalAlpha = o.alpha;
  }
  if (lk.extras.includes('protege')) seg(ctx, mid(s.elF, s.haF, 0.3), mid(s.elF, s.haF, 0.85), W + 1, fl ? '#fff' : '#9aa5b1');
  if (staff && !o.weapon) drawStaff(ctx, s, f, o.time, fl);
  drawHeld(ctx, s, lk, f, o);
  dot(ctx, s.haF, W * 0.62, C(lk.fist ?? lk.skin));

  // 6) Contre-jour (lumière de néon sur le dos).
  if (!fl) {
    ctx.globalAlpha = o.alpha * 0.35;
    const r = -f * 1.4;
    seg(ctx, { x: s.neck.x + r, y: s.neck.y }, { x: s.pelvis.x + r, y: s.pelvis.y }, 1.6, o.rim);
    seg(ctx, { x: s.head.x + r - f * 2, y: s.head.y - 4 }, { x: s.head.x + r - f * 4, y: s.head.y + 2 }, 1.4, o.rim);
    seg(ctx, { x: s.hipB.x + r, y: s.hipB.y }, { x: s.knB.x + r, y: s.knB.y }, 1.2, o.rim);
  }
  ctx.restore();
};

const off = (p: V, f: number): V => ({ x: p.x + f * 1.6, y: p.y - 1.2 });

const mid = (a: V, b: V, t: number): V => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

const shoe = (ctx: CanvasRenderingContext2D, p: V, f: number, color: string, grow: number): void => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(p.x + f * 3, p.y - 1, 6.5 + grow, 3.4 + grow, 0, 0, Math.PI * 2);
  ctx.fill();
};

const hook = (ctx: CanvasRenderingContext2D, p: V, f: number): void => {
  ctx.strokeStyle = '#c9ced6';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(p.x + f * 3, p.y + 3, 5, -Math.PI / 2, Math.PI * 0.9, f < 0);
  ctx.stroke();
};

const coatTail = (ctx: CanvasRenderingContext2D, s: Skel, f: number, color: string): void => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(s.pelvis.x - f * 8, s.pelvis.y - 6);
  ctx.lineTo(s.pelvis.x + f * 8, s.pelvis.y - 6);
  ctx.lineTo((s.knF.x + s.knB.x) / 2 + f * 6, Math.max(s.knF.y, s.knB.y) + 8);
  ctx.lineTo((s.knF.x + s.knB.x) / 2 - f * 14, Math.max(s.knF.y, s.knB.y) + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 1.6;
  ctx.stroke();
};

const torsoDetails = (ctx: CanvasRenderingContext2D, s: Skel, lk: Look, f: number, fl: boolean): void => {
  if (fl) return;
  const ex = lk.extras;
  ctx.save();
  torsoPath(ctx, s, lk, f, 0);
  ctx.clip();
  // Ombre propre côté dos.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(s.pelvis.x - f * 30, s.neck.y - 10, f * 26, 60);
  ctx.fillStyle = lk.top2;
  if (ex.includes('gilet')) {
    // Débardeur blanc sous le gilet en jean.
    seg(ctx, { x: s.neck.x + f * 1, y: s.neck.y + 2 }, { x: s.pelvis.x + f * 1, y: s.pelvis.y - 2 }, 6, lk.top2);
  } else if (ex.includes('tablier')) {
    ctx.fillRect(s.pelvis.x - 9, s.neck.y + 6, 18, 40);
    ctx.fillStyle = '#8c1c13';
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(s.pelvis.x + f * 3, s.pelvis.y - 10, 3, 0, Math.PI * 2);
    ctx.arc(s.pelvis.x - f * 2, s.pelvis.y - 4, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    // Bande de couleur (veste, survêtement).
    seg(ctx, { x: s.neck.x + f * 3, y: s.neck.y }, { x: s.pelvis.x + f * 4, y: s.pelvis.y }, 2.2, lk.top2);
  }
  // Ceinture.
  seg(ctx, { x: s.pelvis.x - 12, y: s.pelvis.y - 1 }, { x: s.pelvis.x + 12, y: s.pelvis.y - 1 }, 2.6, 'rgba(10,8,12,0.7)');
  ctx.restore();
};

const drawHead = (ctx: CanvasRenderingContext2D, s: Skel, lk: Look, f: number, fl: boolean, p: Pose): void => {
  const h = s.head;
  const ex = lk.extras;
  const hairC = fl ? '#fff' : lk.hair;
  // Cheveux derrière la tête.
  if (lk.hairStyle === 'tresses') {
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(p.lean * 3 + i) * 2;
      seg(ctx, { x: h.x - f * (3 + i * 2), y: h.y - 2 }, { x: h.x - f * (7 + i * 2) + sway, y: h.y + 13 + i }, 4.4, OUT);
      seg(ctx, { x: h.x - f * (3 + i * 2), y: h.y - 2 }, { x: h.x - f * (7 + i * 2) + sway, y: h.y + 13 + i }, 2.4, hairC);
    }
  }
  if (lk.hairStyle === 'queue') {
    seg(ctx, { x: h.x - f * 5, y: h.y - 5 }, { x: h.x - f * 14, y: h.y + 6 }, 6, OUT);
    seg(ctx, { x: h.x - f * 5, y: h.y - 5 }, { x: h.x - f * 14, y: h.y + 6 }, 3.6, hairC);
  }
  if (lk.hairStyle === 'afro') dot(ctx, { x: h.x - f * 1.5, y: h.y - 3 }, HEAD + 5, fl ? '#fff' : lk.hair);
  dot(ctx, h, HEAD, fl ? '#fff' : lk.skin);
  if (fl) return;
  // Ombre de la joue côté dos.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.arc(h.x - f * 3, h.y + 1, HEAD - 2, 0, Math.PI * 2);
  ctx.fill();
  // Coiffures.
  ctx.fillStyle = lk.hair;
  switch (lk.hairStyle) {
    case 'tresses':
    case 'rase':
    case 'queue':
      ctx.beginPath();
      ctx.arc(h.x - f * 0.5, h.y - 1.5, HEAD + 0.2, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
      break;
    case 'chignon':
      ctx.beginPath();
      ctx.arc(h.x, h.y - 1.5, HEAD + 0.3, Math.PI * 1.0, Math.PI * 2);
      ctx.fill();
      dot(ctx, { x: h.x - f * 3, y: h.y - HEAD - 3 }, 4.4, lk.hair);
      seg(ctx, { x: h.x - HEAD, y: h.y - 3 }, { x: h.x + HEAD, y: h.y - 3 }, 2, '#ffc233');
      break;
    case 'casquette':
    case 'kepi':
    case 'capitaine':
      ctx.beginPath();
      ctx.arc(h.x, h.y - 2, HEAD + 0.6, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(h.x - (f > 0 ? 0 : HEAD + 5), h.y - 3.2, HEAD + 5, 2.6);
      if (lk.hairStyle === 'capitaine') {
        seg(ctx, { x: h.x - HEAD, y: h.y - 5 }, { x: h.x + HEAD, y: h.y - 5 }, 1.6, '#e9c46a');
      }
      break;
    case 'bandana':
      ctx.beginPath();
      ctx.arc(h.x, h.y - 1.5, HEAD + 0.4, Math.PI * 1.0, Math.PI * 2);
      ctx.fill();
      seg(ctx, { x: h.x - f * HEAD, y: h.y - 3 }, { x: h.x - f * (HEAD + 6), y: h.y + 2 }, 2.4, lk.hair);
      break;
    case 'bonnet':
      ctx.beginPath();
      ctx.arc(h.x, h.y - 1, HEAD + 1, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fill();
      break;
    case 'casque':
      ctx.fillStyle = lk.hair;
      ctx.beginPath();
      ctx.arc(h.x, h.y - 2, HEAD + 2, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(h.x - HEAD - 4, h.y - 3, (HEAD + 4) * 2, 2.5);
      break;
    default:
      break;
  }
  // Barbe, moustache.
  if (ex.includes('barbe')) {
    ctx.fillStyle = lk.hairStyle === 'capitaine' ? '#e9e9e9' : '#1a1210';
    ctx.beginPath();
    ctx.arc(h.x + f * 1.5, h.y + 3, HEAD - 2.5, 0, Math.PI);
    ctx.fill();
  }
  if (ex.includes('moustache')) seg(ctx, { x: h.x + f * 2, y: h.y + 2.6 }, { x: h.x + f * 8, y: h.y + 2.6 }, 1.8, '#1a1210');
  // Visage : masques ou yeux.
  if (ex.includes('masque')) {
    ctx.fillStyle = lk.top2;
    ctx.beginPath();
    ctx.moveTo(h.x - f * 1, h.y - 5);
    ctx.lineTo(h.x + f * (HEAD + 1), h.y - 3);
    ctx.lineTo(h.x + f * (HEAD - 1), h.y + 3);
    ctx.lineTo(h.x - f * 1, h.y + 2);
    ctx.fill();
    dot(ctx, { x: h.x + f * 5, y: h.y - 1 }, 1.2, '#fff');
  } else if (ex.includes('masqueBaron')) {
    ctx.fillStyle = '#efe6d2';
    ctx.beginPath();
    ctx.ellipse(h.x + f * 2.5, h.y, HEAD - 1, HEAD + 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    seg(ctx, { x: h.x + f * 2, y: h.y - 7 }, { x: h.x + f * 4, y: h.y + 7 }, 1.2, '#e5c07b');
    dot(ctx, { x: h.x + f * 5.5, y: h.y - 1.5 }, 1.6, '#ff3355');
  } else if (ex.includes('lunettes') || ex.includes('visiere')) {
    seg(ctx, { x: h.x + f * 1, y: h.y - 1.5 }, { x: h.x + f * (HEAD + 0.5), y: h.y - 1.5 }, 3, ex.includes('visiere') ? '#f9c80e' : '#111');
  } else {
    seg(ctx, { x: h.x + f * 4.6, y: h.y - 1.8 }, { x: h.x + f * 6.6, y: h.y - 1.4 }, 1.6, OUT);
  }
  if (ex.includes('casqueAudio')) {
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(h.x, h.y - 1, HEAD + 2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    dot(ctx, { x: h.x - f * 1, y: h.y + 1 }, 3.6, '#c9a227');
  }
};

const drawStaff = (ctx: CanvasRenderingContext2D, s: Skel, f: number, time: number, fl: boolean): void => {
  let dx = s.haF.x - s.haB.x;
  let dy = s.haF.y - s.haB.y;
  let len = Math.hypot(dx, dy);
  if (len < 4) {
    dx = f;
    dy = -0.2;
    len = Math.hypot(dx, dy);
  }
  void time;
  const ux = dx / len;
  const uy = dy / len;
  const c = mid(s.haF, s.haB, 0.5);
  const a = { x: c.x - ux * 40, y: c.y - uy * 40 };
  const b = { x: c.x + ux * 42, y: c.y + uy * 42 };
  seg(ctx, a, b, 5.4, OUT);
  seg(ctx, a, b, 2.8, fl ? '#fff' : '#8d5a2b');
  seg(ctx, { x: b.x - ux * 6, y: b.y - uy * 6 }, b, 3, fl ? '#fff' : '#ffc233');
  seg(ctx, a, { x: a.x + ux * 6, y: a.y + uy * 6 }, 3, fl ? '#fff' : '#ffc233');
};

const drawHeld = (ctx: CanvasRenderingContext2D, s: Skel, lk: Look, f: number, o: FigureOpts): void => {
  const ex = lk.extras;
  const d = { x: s.haF.x - s.elF.x, y: s.haF.y - s.elF.y };
  const l = Math.hypot(d.x, d.y) || 1;
  const u = { x: d.x / l, y: d.y / l };
  const tip = (len: number): V => ({ x: s.haF.x + u.x * len, y: s.haF.y + u.y * len });
  const w = o.weapon;
  const blade = (len: number, width: number, color: string, glow?: string): void => {
    seg(ctx, s.haF, tip(len), width + 3, OUT);
    seg(ctx, s.haF, tip(len), width, o.flash ? '#fff' : color);
    if (glow) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      seg(ctx, s.haF, tip(len), width + 4, glow);
      ctx.restore();
    }
  };
  if (w === 'barre') blade(34, 3.2, '#9aa5b1');
  else if (w === 'batte') blade(30, 4.6, '#b07d4f');
  else if (w === 'pave') dot(ctx, tip(2), 4.6, '#7d7d7d');
  else if (ex.includes('couperet')) {
    blade(10, 3, '#5b3a29');
    ctx.fillStyle = o.flash ? '#fff' : '#d9dde3';
    const t = tip(10);
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(Math.atan2(u.y, u.x));
    ctx.fillRect(0, -2, 16, 10 * (f > 0 ? 1 : -1) - 0);
    ctx.restore();
  } else if (ex.includes('matraque')) blade(22, 3.4, '#1d3c45', 'rgba(94,242,255,0.35)');
  else if (ex.includes('sabre')) blade(40, 2.6, '#dfe7ef', 'rgba(60,230,240,0.45)');
  else if (ex.includes('bouteille')) {
    blade(8, 4.4, '#2f7d32');
  }
};
