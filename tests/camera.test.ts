import { describe, expect, it } from 'vitest';
import { CONTACT, ZOOM_MAX, borner, planLarge, suivre, versEcran, viser } from '../src/render/camera';
import type { Bande, Combattant } from '../src/render/camera';
import { chiffreDegats } from '../src/render/fx';
import { VIEW_H, VIEW_W } from '../src/sim/constants';

// Téléphone 19,5:9 : bande de 853 unités, mêlée centrée entre joystick et boutons.
const tel: Bande = { x0: -96, w: 853, centre: 0.45 };
const bureau: Bande = { x0: 0, w: VIEW_W, centre: 0.5 };
const hero = (x: number, y = 50): Combattant => ({ x, y, hero: true });
const ennemi = (x: number, y = 50): Combattant => ({ x, y, hero: false });

/** Bords visibles (coordonnées avant zoom) pour un cadrage. */
function visible(v: ReturnType<typeof viser>, b: Bande) {
  return { gauche: v.fx - (v.sx - b.x0) / v.zoom, droite: v.fx + (b.x0 + b.w - v.sx) / v.zoom, haut: v.ay - v.ay / v.zoom, bas: v.ay + (VIEW_H - v.ay) / v.zoom };
}

describe('caméra de combat', () => {
  it('plan large quand personne n’est au contact', () => {
    expect(viser([hero(300)], tel).zoom).toBe(1);
    expect(viser([hero(100), ennemi(100 + CONTACT + 50)], tel).zoom).toBe(1);
    expect(viser([ennemi(200)], tel).zoom).toBe(1);
  });

  it('resserre l’image sur une mêlée serrée, sans dépasser le maximum', () => {
    const v = viser([hero(300), ennemi(360)], tel);
    expect(v.zoom).toBe(ZOOM_MAX);
    expect(v.zoom).toBeGreaterThan(1.2);
  });

  it('garde tous les combattants au contact dans l’image', () => {
    for (const b of [tel, bureau]) {
      const gens = [hero(260), ennemi(60), ennemi(470), ennemi(430, 100)];
      const v = viser(gens, b);
      const vis = visible(v, b);
      for (const c of gens) {
        const p = versEcran(v, c.x, 236 + c.y);
        expect(p.x).toBeGreaterThanOrEqual(b.x0 - 1);
        expect(p.x).toBeLessThanOrEqual(b.x0 + b.w + 1);
      }
      expect(vis.gauche).toBeGreaterThanOrEqual(b.x0 - 1e-6);
      expect(vis.droite).toBeLessThanOrEqual(b.x0 + b.w + 1e-6);
    }
  });

  it('ne montre jamais de vide : l’image zoomée reste dans le décor et le sol n’est pas coupé', () => {
    for (const fx of [-500, -96, 0, 300, 757, 2000]) {
      const v = borner({ zoom: 1.28, fx, sx: tel.x0 + tel.w * 0.45, ay: 340 }, tel);
      const vis = visible(v, tel);
      expect(vis.gauche).toBeGreaterThanOrEqual(tel.x0 - 1e-6);
      expect(vis.droite).toBeLessThanOrEqual(tel.x0 + tel.w + 1e-6);
      expect(vis.haut).toBeGreaterThanOrEqual(0);
      expect(vis.bas).toBeLessThanOrEqual(VIEW_H + 1e-6);
    }
  });

  it('pose la mêlée au centre de la zone libre sur téléphone (entre joystick et boutons)', () => {
    const v = viser([hero(330), ennemi(380)], tel);
    const centre = versEcran(v, 355, 280).x;
    expect(Math.abs(centre - (tel.x0 + tel.w * 0.45))).toBeLessThan(2);
  });

  it('suit en douceur, puis atteint la cible', () => {
    let cur = planLarge(tel);
    const cible = viser([hero(330), ennemi(380)], tel);
    cur = suivre(cur, cible, tel);
    expect(cur.zoom).toBeGreaterThan(1);
    expect(cur.zoom).toBeLessThan(1.05);
    for (let i = 0; i < 200; i++) cur = suivre(cur, cible, tel);
    expect(cur.zoom).toBeCloseTo(cible.zoom, 3);
    expect(cur.fx).toBeCloseTo(cible.fx, 1);
  });
});

describe('chiffres de dégâts', () => {
  it('plus gros quand ça fait mal, bornés, rouges quand on encaisse', () => {
    expect(chiffreDegats(4, false, false).taille).toBeGreaterThanOrEqual(15);
    expect(chiffreDegats(30, false, true).taille).toBeGreaterThan(chiffreDegats(8, false, false).taille);
    expect(chiffreDegats(500, false, true).taille).toBe(30);
    expect(chiffreDegats(10, true, false).couleur).toBe('#ff4d6d');
    expect(chiffreDegats(10, false, false).couleur).not.toBe('#ff4d6d');
  });
});
