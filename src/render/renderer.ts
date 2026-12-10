import { FLOOR_TOP, VIEW_H, VIEW_W } from '../sim/constants';
import { ECRAN } from './cadre';
import type { Game } from '../sim/game';
import type { Actor } from '../sim/types';
import { COGNE, borner, planLarge, suivre, viser } from './camera';
import type { Bande, Combattant, Visee } from './camera';
import { drawFigure } from './figure';
import { ondulation, reflet, solMouille } from './reflets';
import { Fx } from './fx';
import { Hud, hudText } from './hud';
import { ENCRE, PAPIER, ROUGE, ROUGE_CLAIR, TURQUOISE, bandeau } from './neon';
import { lookFor } from './looks';
import { drawBreakable, drawHazard, drawPickup, drawProjectile } from './objects';
import { poseFor } from './poses';
import { drawBackProps, drawFloor, drawGrade, drawPainted, drawRain, drawSky, makeRain } from './scene';

export type Images = Record<string, HTMLImageElement | undefined>;

interface Card {
  title: string;
  sub: string;
  t: number;
  dur: number;
  color: string;
}

/** Rendu complet d'une image de jeu sur un canvas 2D. */
export class Renderer {
  readonly fx = new Fx();
  private hud = new Hud();
  private rain = makeRain(110);
  private lastCam = 0;
  private card: Card | null = null;
  private lightning = 0;
  private say: { text: string; who: string; t: number } | null = null;
  lowFx = false;
  /** Reflets dessinés à la dernière image (pour les tests). */
  reflets = 0;
  /** Écran tactile : la mêlée est centrée entre le joystick et les boutons. */
  tactile = false;
  /** Caméra de combat (resserrement sur la mêlée), lissée d'une image à l'autre. */
  vue: Visee | null = null;
  private cogne = 0;

  constructor(private images: Images) {}

  setImages(images: Images): void {
    this.images = images;
  }

  /** Bandeau de titre : rouge affiche par défaut, encre pour l'entrée d'un boss. */
  showCard(title: string, sub: string, color: string = ROUGE, dur = 150): void {
    this.card = { title, sub, t: 0, dur, color };
  }

  /** Transmet les événements de la dernière image de simulation aux effets. */
  feed(g: Game): void {
    this.fx.feed(g.events, g.camX);
    for (const e of g.events) {
      if (e.type === 'hit' && e.heavy) this.cogne = Math.max(this.cogne, COGNE.lourd);
      if (e.type === 'ko' && e.boss) this.cogne = Math.max(this.cogne, COGNE.boss);
      if (e.type === 'boss') this.showCard(e.name.toUpperCase(), e.title, ENCRE, 140);
      if (e.type === 'say') this.say = { text: e.text, who: e.who, t: 0 };
      if (e.type === 'stageClear') this.showCard('NIVEAU TERMINÉ', g.stage.name, ROUGE, 240);
    }
    for (const a of g.actors) {
      if (a.state === 'down' && a.t === 1) this.fx.dust(a.x - g.camX, FLOOR_TOP + a.y);
    }
  }

  draw(ctx: CanvasRenderingContext2D, g: Game, time: number): void {
    this.fx.update();
    const cam = g.camX;
    const key = g.stageKey;
    const look = g.stageLook;
    ctx.save();
    if (this.fx.shake > 0) ctx.translate((Math.random() - 0.5) * this.fx.shake, (Math.random() - 0.5) * this.fx.shake * 0.6);
    this.cadrer(ctx, g);

    const img = this.images[key];
    if (img && img.complete && img.naturalWidth > 0) {
      drawPainted(ctx, img, cam, g.survival ? 0 : g.stage.length);
    } else {
      drawSky(ctx, key, look, cam, time);
    }
    drawBackProps(ctx, key, look, cam, time);
    drawFloor(ctx, key, look, cam, time, !!img?.naturalWidth);

    // Alertes de danger au sol.
    for (const h of g.hazards) if (h.t < h.warn) drawHazard(ctx, h, h.x - cam, FLOOR_TOP + h.y);

    // Ombres.
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    for (const a of g.actors) {
      if (a.state === 'dead' && a.respawn === 0) continue;
      if (a.respawn > 0) continue;
      const r = 18 * a.scale * Math.max(0.5, 1 - a.z / 200);
      ctx.beginPath();
      ctx.ellipse(a.x - cam, FLOOR_TOP + a.y, a.state === 'down' ? r * 1.8 : r, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Reflets des combattants dans le bitume mouillé (sous les entités, au-dessus du sol).
    this.reflets = 0;
    if (solMouille(key, look.pluie) && !this.lowFx) {
      for (const a of g.actors) {
        if (a.state === 'dead' || a.respawn > 0) continue;
        if (a.x - cam < ECRAN.x0 - 80 || a.x - cam > ECRAN.x0 + ECRAN.w + 80) continue;
        this.drawReflet(ctx, a, cam, time);
      }
    }

    // Entités triées par profondeur.
    type D = { y: number; draw: () => void };
    const list: D[] = [];
    for (const b of g.breakables) list.push({ y: b.y, draw: () => drawBreakable(ctx, b, b.x - cam, FLOOR_TOP + b.y) });
    for (const p of g.pickups) list.push({ y: p.y - 0.5, draw: () => drawPickup(ctx, p, p.x - cam, FLOOR_TOP + p.y, time) });
    for (const a of g.actors) {
      if ((a.state === 'dead' && a.team !== 'hero') || a.respawn > 0 || (a.team === 'hero' && a.state === 'dead')) continue;
      if (a.x - cam < ECRAN.x0 - 80 || a.x - cam > ECRAN.x0 + ECRAN.w + 80) continue;
      list.push({ y: a.y + (a.state === 'grabbed' ? 0.2 : 0), draw: () => this.drawActor(ctx, a, cam, time, look.neon2, g) });
    }
    list.sort((p, q) => p.y - q.y);
    for (const d of list) d.draw();

    for (const p of g.projectiles) drawProjectile(ctx, p, p.x - cam, FLOOR_TOP + p.y, time);
    for (const h of g.hazards) if (h.t >= h.warn || h.kind === 'poutre') drawHazard(ctx, h, h.x - cam, FLOOR_TOP + h.y);
    this.fx.draw(ctx);
    if (look.pluie && !this.lowFx) drawRain(ctx, this.rain, cam - this.lastCam);
    this.lastCam = cam;
    if (key === 'toit') {
      if (this.lightning > 0) this.lightning--;
      else if (Math.random() < 0.004) this.lightning = 9;
      if (g.hazards.some((h) => h.t === h.warn)) this.lightning = 8;
    }
    drawGrade(ctx, look, Math.max(this.fx.flash, this.lightning));
    if (this.fx.rageT > 0) {
      ctx.fillStyle = `rgba(255,51,85,${(this.fx.rageT / 30) * 0.35})`;
      ctx.fillRect(ECRAN.x0, 0, ECRAN.w, VIEW_H);
    }
    ctx.restore();

    // HUD calé sur les bords de l'écran entier.
    ctx.save();
    ctx.translate(ECRAN.x0, 0);
    this.hud.draw(ctx, g, time, ECRAN.w);
    ctx.restore();
    // Réplique et bandeau centrés sur l'écran entier.
    ctx.save();
    ctx.translate(ECRAN.x0 + (ECRAN.w - VIEW_W) / 2, 0);
    this.drawSay(ctx);
    ctx.restore();
    ctx.save();
    ctx.translate(ECRAN.x0, 0);
    this.drawCard(ctx, g, ECRAN.w);
    ctx.restore();
  }

  /** Caméra de combat : resserre l'image sur la mêlée (le HUD, dessiné ensuite, n'est pas touché). */
  private cadrer(ctx: CanvasRenderingContext2D, g: Game): void {
    const b: Bande = { x0: ECRAN.x0, w: ECRAN.w, centre: this.tactile ? 0.45 : 0.5 };
    const gens: Combattant[] = [];
    for (const a of g.actors) {
      if (a.state === 'dead' || a.respawn > 0) continue;
      gens.push({ x: a.x - g.camX, y: a.y, hero: a.team === 'hero' });
    }
    // Pendant un bandeau (début de niveau, boss), plan large pour bien le voir.
    const cible = this.card ? planLarge(b) : viser(gens, b);
    const cur = this.vue ?? planLarge(b);
    this.vue = suivre(cur, cible, b);
    this.cogne *= 0.85;
    if (this.cogne < 0.002) this.cogne = 0;
    const v = borner({ ...this.vue, zoom: this.vue.zoom + this.cogne }, b);
    if (v.zoom <= 1.0005) return;
    ctx.translate(v.sx, v.ay);
    ctx.scale(v.zoom, v.zoom);
    ctx.translate(-v.fx, -v.ay);
  }

  private drawActor(ctx: CanvasRenderingContext2D, a: Actor, cam: number, time: number, rim: string, g: Game): void {
    const sx = a.x - cam;
    const sy = FLOOR_TOP + a.y - a.z;
    const po = poseFor(a, time);
    const lk = lookFor(a.team, a.kind, a.pal);
    let alpha = 1;
    if (a.hp <= 0 && a.state === 'down' && a.t > 16) alpha = Math.floor(a.t / 3) % 2 ? 0.25 : 1;
    if (a.team === 'hero' && a.invuln > 0 && a.state !== 'attack' && Math.floor(a.invuln / 4) % 2) alpha = 0.45;
    const facing = (po.flip ? -a.facing : a.facing) as 1 | -1;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(a.scale * 1.14, a.scale * 1.14);
    // Traînée du coup.
    if (po.trail > 0.5 && a.move && a.move.damage > 0 && !this.lowFx) {
      const m = a.move;
      const r = Math.max(24, m.reach[1] * 0.9);
      const midZ = -(m.zr[0] + m.zr[1]) / 2;
      ctx.save();
      ctx.globalAlpha = 0.28 * po.trail;
      ctx.fillStyle = a.team === 'hero' ? '#ffffff' : '#ffb3c1';
      ctx.beginPath();
      if (m.around) {
        ctx.ellipse(0, midZ, r, 10, 0, 0, Math.PI * 2);
      } else {
        const start = facing > 0 ? -0.9 : Math.PI - 0.9;
        ctx.arc(0, midZ, r, start, start + 1.8);
        ctx.arc(0, midZ, r * 0.6, start + 1.8, start, true);
      }
      ctx.fill();
      ctx.restore();
    }
    let aura: string | null = null;
    if (a.move && (a.move.id.endsWith('R') && a.team === 'hero')) aura = 'rgba(255,51,85,0.55)';
    else if (a.boss && a.phase > 0) aura = Math.floor(time / 8) % 2 ? 'rgba(255,40,60,0.35)' : 'rgba(255,40,60,0.2)';
    else if (a.team === 'hero' && a.rage >= 100) aura = 'rgba(255,51,85,0.18)';
    drawFigure(ctx, po.pose, lk, {
      facing, flash: a.flash > 4, rim, weapon: a.weapon, alpha, aura, time, swing: false,
    });
    ctx.restore();
    void g;
  }

  /** Le combattant renversé sous ses pieds, pâle et écrasé, qui ondule comme une flaque. */
  private drawReflet(ctx: CanvasRenderingContext2D, a: Actor, cam: number, time: number): void {
    const r = reflet(a.z);
    if (!r) return;
    const sx = a.x - cam;
    const sol = FLOOR_TOP + a.y;
    const po = poseFor(a, time);
    const lk = lookFor(a.team, a.kind, a.pal);
    const facing = (po.flip ? -a.facing : a.facing) as 1 | -1;
    const k = a.scale * 1.14;
    ctx.save();
    ctx.translate(sx, sol + r.dy);
    ctx.transform(1, 0, ondulation(time, a.x), 1, 0, 0);
    ctx.scale(k, -k * r.ecrase);
    drawFigure(ctx, po.pose, lk, { facing, flash: false, rim: '#000000', weapon: a.weapon, alpha: r.alpha, aura: null, time, swing: false });
    ctx.restore();
    this.reflets++;
  }

  private drawSay(ctx: CanvasRenderingContext2D): void {
    if (!this.say) return;
    this.say.t++;
    if (this.say.t > 170) {
      this.say = null;
      return;
    }
    const a = Math.min(1, this.say.t / 10, (170 - this.say.t) / 15);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '600 13px "Inter", "Segoe UI", sans-serif';
    const box = layoutSay(ctx.measureText(this.say.text).width, !!this.say.who, !!this.card);
    // Carton de réplique : papier d'affiche en biais, le nom sur son bandeau rouge.
    bandeau(ctx, box.x - 4, box.y, box.w, box.h, PAPIER, ENCRE, 8);
    if (this.say.who) {
      const who = this.say.who.toUpperCase();
      ctx.font = '14px "Bebas Neue", Impact, sans-serif';
      bandeau(ctx, box.x + 6, box.y - 7, ctx.measureText(who).width + 16, 17, ROUGE, ENCRE, 5);
      ctx.textAlign = 'left';
      ctx.fillStyle = PAPIER;
      ctx.fillText(who, box.x + 16, box.y + 7);
    }
    ctx.font = '600 13px "Inter", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = ENCRE;
    ctx.fillText(this.say.text, VIEW_W / 2, box.y + box.h - 9);
    ctx.restore();
  }

  private drawCard(ctx: CanvasRenderingContext2D, g: Game, W = VIEW_W): void {
    if (g.phase === 'intro' && g.phaseT === 1) {
      this.showCard(g.survival ? 'SURVIE' : `NIVEAU ${g.stage.id}`, g.survival ? 'Tiens le plus longtemps possible' : g.stage.name, ROUGE, 120);
    }
    const c = this.card;
    if (!c) return;
    c.t++;
    if (c.t > c.dur) {
      this.card = null;
      return;
    }
    const inK = Math.min(1, c.t / 12);
    const outK = Math.min(1, (c.dur - c.t) / 14);
    const k = Math.min(inK, outK);
    ctx.save();
    ctx.globalAlpha = k;
    const y = CARD_Y;
    // Bandeau oblique imprimé : un filet turquoise au-dessus, la couleur, un filet d'encre en dessous.
    const boss = c.color === ENCRE;
    const band = (dy: number, h: number, fill: string): void => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, y - 34 + dy);
      ctx.lineTo(W, y - 44 + dy);
      ctx.lineTo(W, y - 44 + dy + h);
      ctx.lineTo(0, y - 34 + dy + h);
      ctx.closePath();
      ctx.fill();
    };
    band(-4, 8, boss ? ROUGE : TURQUOISE);
    band(64, 8, boss ? ROUGE : ENCRE);
    band(0, 68, c.color);
    const slide = (1 - inK) * 80;
    hudText(ctx, c.title, W / 2 - slide + 3, y + 9, 44, boss ? TURQUOISE : ENCRE, 'center', 0);
    hudText(ctx, c.title, W / 2 - slide, y + 6, 44, boss ? ROUGE_CLAIR : PAPIER, 'center', 0);
    hudText(ctx, c.sub.toUpperCase(), W / 2 + slide, y + 24, 15, PAPIER, 'center', 3);
    ctx.restore();
  }
}

/** Centre vertical du bandeau de titre (NIVEAU TERMINÉ, boss…) ; il s'étend de CARD_Y − 44 à CARD_Y + 34. */
export const CARD_Y = VIEW_H * 0.42;
const SAY_Y = 76;

/**
 * Place la bulle de réplique : largeur mesurée sur le vrai texte, et, si un bandeau de titre
 * est affiché, au-dessus de lui plutôt que par-dessus.
 */
export const layoutSay = (textW: number, hasWho: boolean, cardActive: boolean): { x: number; y: number; w: number; h: number } => {
  const h = hasWho ? 42 : 30;
  const w = Math.min(VIEW_W - 16, Math.max(hasWho ? 160 : 80, Math.ceil(textW) + 32));
  const y = cardActive ? Math.min(SAY_Y, CARD_Y - 44 - 6 - h) : SAY_Y;
  return { x: Math.round((VIEW_W - w) / 2), y, w, h };
};
