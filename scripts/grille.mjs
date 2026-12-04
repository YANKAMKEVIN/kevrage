/**
 * Grille top 10 mobile, mesurée dans un vrai navigateur, au doigt, sur un téléphone neuf :
 * accueil à un seul gros bouton sous le pouce (72-79 % de la hauteur, au moins 240 × 52),
 * un seul toucher avant de jouer, premier geste en moins de 10 s guidé par une main fantôme
 * qui ne vole aucun toucher puis disparaît pour de bon, cibles d'au moins 44 px, contrastes,
 * fin de niveau qui arrive en file et K.O. qui dit pourquoi et se relance en un toucher.
 * Usage : npm run build && npm run grille   (PORT=xxxx pour un autre port, CHROME_PATH pour un autre Chromium)
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const OUT = process.env.OUT ?? 'captures-e2e';
const PORT = Number(process.env.PORT ?? 4182);
mkdirSync(OUT, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true });
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill(); } };
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const BASE = `http://localhost:${PORT}/`;
if (!(await (await fetch(BASE)).text()).includes('KEVRAGE')) {
  console.error(`ÉCHEC : le port ${PORT} sert une autre page que KEVRAGE`);
  stopServer();
  process.exit(1);
}

const launch = {};
if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launch);
const errors = [];
let failed = 0;
const check = (ok, msg) => {
  console.log(`${ok ? '✔' : '✘'} ${msg}`);
  if (!ok) failed++;
  return ok;
};
const fatal = async (msg) => {
  console.error('ÉCHEC :', msg);
  await browser.close();
  stopServer();
  process.exit(1);
};

// ——— Mesures ———
const lum = (c) => {
  const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
/** Contraste WCAG d'une couleur CSS (rgb ou rgba, alpha composé) posée sur un fond opaque. */
const contrast = (css, bg) => {
  const [r, g, b, a = 1] = css.match(/[\d.]+/g).map(Number);
  const c = [r, g, b].map((v, k) => v * a + bg[k] * (1 - a));
  const [hi, lo] = [lum(c), lum(bg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
// Les teintes de l'affiche : encre, blanc papier, et le rouge du bandeau d'action (trame d'encre comprise, plus sombre).
const ENCRE = [17, 19, 24];
const PAPIER = [244, 244, 244];
const ACTION = [[215, 38, 61]];
const readable = async (page, selectors, bgs) => {
  for (const sel of selectors) {
    const color = await page.locator(sel).first().evaluate((el) => getComputedStyle(el).color);
    const worst = Math.min(...bgs.map((bg) => contrast(color, bg)));
    check(worst >= 4.5, `contraste de « ${sel} » : ${worst.toFixed(2)}:1`);
  }
};
/** Attend la fin des animations d'entrée (les boucles infinies, elles, ne finissent jamais). */
const settled = (page, sel) =>
  page.waitForFunction((s) => {
    const el = document.querySelector(s);
    return !!el && el.getAnimations({ subtree: true }).every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity);
  }, sel, { timeout: 15000 });
/** Toutes les cibles visibles font au moins 44 × 44 px. */
const targets = async (page, where) => {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, input, .t-btn')]
      .filter((e) => e.offsetParent !== null || e.closest('#tactile.visible'))
      .map((e) => ({ t: (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 24), r: e.getBoundingClientRect() }))
      .filter((x) => x.r.width > 0 && (x.r.width < 44 || x.r.height < 44))
      .map((x) => `${x.t} ${Math.round(x.r.width)}×${Math.round(x.r.height)}`));
  check(small.length === 0, `${where} : toutes les cibles font au moins 44 × 44 px${small.length ? ` (trop petites : ${small.join(', ')})` : ''}`);
};
const kev = (page) => page.evaluate(() => {
  const a = window.__kevrage;
  const h = a.game?.heroes[0];
  return { state: a.state, phase: a.game?.phase, x: h?.x, done: a.save.data.tutorialDone, step: document.getElementById('guide')?.dataset.etape ?? '' };
});
const center = async (loc) => {
  const b = await loc.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, b };
};
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errors.push(m.text());
  });
};
const phone = (viewport) => browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

/** Accueil : un seul bouton d'action, centré entre 72 et 79 % de la hauteur, au moins 240 × 52. */
const home = async (page, label) => {
  await page.waitForSelector('#titre');
  await settled(page, '#titre .titre-action');
  const main = page.getByTestId('principal');
  const h = page.viewportSize().height;
  const { b } = await center(main);
  const at = (b.y + b.height / 2) / h;
  check((await page.locator('#titre .b-main').count()) === 1, `${label} : une seule couleur d'action à l'accueil`);
  check(at >= 0.72 && at <= 0.79, `${label} : bouton principal centré à ${(at * 100).toFixed(1)} % de la hauteur (72-79 %)`);
  check(b.width >= 240 && b.height >= 52, `${label} : bouton principal de ${Math.round(b.width)} × ${Math.round(b.height)} (au moins 240 × 52)`);
  // Rien ne sort de l'affiche : le titre (incliné), le bandeau d'action et les liens du générique.
  const overflow = await page.evaluate(() => {
    const out = (sel) => [...document.querySelectorAll(sel)].some((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5; });
    return out('#titre .b-lien') || out('#titre .logo') || out('[data-testid=principal]');
  });
  check(!overflow, `${label} : titre, bandeau d'action et générique tiennent dans l'écran`);
  return main;
};

// ——— 1. Accueil en portrait (navigateur du téléphone) ———
for (const viewport of [{ width: 412, height: 915 }, { width: 360, height: 640 }]) {
  const ctx = await phone(viewport);
  const page = await ctx.newPage();
  watch(page);
  await page.goto(BASE);
  await home(page, `portrait ${viewport.width}×${viewport.height}`);
  // Affiche debout : l'accroche est sur son bandeau rouge, le générique sur sa bande d'encre.
  await readable(page, ['.accroche'], ACTION);
  await readable(page, ['.b-lien:not(:disabled)', '.b-lien:disabled'], [ENCRE]);
  await targets(page, `accueil ${viewport.width}×${viewport.height}`);
  await page.screenshot({ path: `${OUT}/50_grille_accueil_${viewport.width}.png` });
  await ctx.close();
}

// ——— 1 bis. Affiche couchée sur d'autres écrans (tablette, ordinateur) : rien ne déborde ———
for (const viewport of [{ width: 1024, height: 768 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 800, height: 360 }]) {
  const wide = await browser.newContext({ viewport });
  const wp = await wide.newPage();
  watch(wp);
  await wp.goto(BASE);
  await home(wp, `paysage ${viewport.width}×${viewport.height}`);
  await wide.close();
}

// ——— 2. Premier lancement en paysage (comme l'appli) : un seul toucher, puis la main guide ———
const ctx = await phone({ width: 915, height: 412 });
const page = await ctx.newPage();
watch(page);
const t0 = Date.now();
await page.goto(BASE);
const main = await home(page, 'paysage 915×412');
check((await main.textContent()).trim() === 'Cogner', 'nouveau joueur : le bouton principal dit « Cogner »');
await readable(page, ['.accroche'], ACTION);
await readable(page, ['.b-lien:not(:disabled)', '.b-lien:disabled'], [ENCRE]);
check(await page.locator('.logo').evaluate((e) => getComputedStyle(e, '::before').animationName === 'reperage'), 'mouvement signature : le repérage de la plaque turquoise saute sous le titre');
await readable(page, ['.b-principal'], ACTION);
await targets(page, 'accueil paysage');

let taps = 0;
await main.tap();
taps++;
await page.waitForFunction(() => window.__kevrage.state === 'play');
check(taps === 1, `${taps} toucher entre l'accueil et la partie (1, sans carte de récit)`);
check((await page.locator('.recit').count()) === 0, 'pas de carte de récit avant le premier niveau lancé depuis « Cogner »');

// La main se pose sur le joystick ; FRAPPE et les autres boutons s'assombrissent.
const hand = page.getByTestId('main-guide');
await hand.waitFor({ state: 'visible' });
check((await kev(page)).step === 'avancer', 'la main montre d’abord le joystick');
check(await page.locator('.t-pad').evaluate((e) => getComputedStyle(e).filter.includes('brightness')), 'le reste des commandes est assombri (filter)');
check(await hand.evaluate((e) => getComputedStyle(e).pointerEvents === 'none'), 'la main ne prend aucun toucher (pointer-events: none)');
await readable(page, ['.guide-consigne'], ACTION);
await targets(page, 'commandes tactiles');
await page.screenshot({ path: `${OUT}/51_grille_main_joystick.png` });

// Premier geste « à travers » la main : glisser vers la droite depuis le bout du doigt.
const tip = await page.evaluate(() => {
  const r = document.querySelector('.t-stick').getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
const cdp = await ctx.newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const x0 = (await kev(page)).x;
await touch('touchStart', tip.x, tip.y);
for (let i = 1; i <= 8; i++) await touch('touchMove', tip.x + i * 9, tip.y);
await page.waitForFunction((x) => window.__kevrage.game.heroes[0].x > x + 4, x0, { timeout: 10000 });
const firstGesture = Date.now() - t0;
check(firstGesture < 10000, `premier geste fait ${(firstGesture / 1000).toFixed(1)} s après l'ouverture (moins de 10 s)`);
await page.waitForFunction(() => document.getElementById('guide').dataset.etape !== 'avancer', null, { timeout: 5000 });
check(!(await hand.isVisible()), 'une fois le héros parti, la main se retire');

// On avance jusqu'au premier adversaire : la main passe sur FRAPPE.
await page.waitForFunction(() => document.getElementById('guide').dataset.etape === 'frapper', null, { timeout: 30000 }).catch(() => {});
await touch('touchEnd', 0, 0);
if (!check((await kev(page)).step === 'frapper', 'un adversaire à portée : la main passe sur FRAPPE')) await fatal(JSON.stringify(await kev(page)));
await page.waitForTimeout(400);
const atk = await center(page.locator('.t-attack'));
const hb = await hand.boundingBox();
const tipNow = { x: hb.x + (29 / 64) * hb.width, y: hb.y + (7 / 64) * hb.height };
check(Math.hypot(tipNow.x - atk.x, tipNow.y - atk.y) < atk.b.width / 2, 'le bout du doigt est sur FRAPPE');
check(await page.locator('.t-stick').evaluate((e) => getComputedStyle(e).filter.includes('brightness')), 'joystick et autres boutons assombris');
await page.screenshot({ path: `${OUT}/52_grille_main_frappe.png` });
// Le toucher passe à travers la main et frappe.
await page.touchscreen.tap(atk.x, atk.y);
await page.waitForFunction(() => window.__kevrage.save.data.tutorialDone, null, { timeout: 3000 }).catch(() => {});
check((await kev(page)).done, 'premier coup donné : guidage terminé et retenu dans la sauvegarde');
check(!(await hand.isVisible()) && !(await page.locator('#guide').isVisible()), 'la main et la consigne ont disparu');
check(!(await page.locator('.t-stick').evaluate((e) => getComputedStyle(e).filter.includes('brightness'))), 'les commandes ne sont plus assombries');

// Elle ne revient pas : rechargement, reprise de la partie, pas de main.
await page.reload();
const cont = await home(page, 'retour');
check(/Continuer — niveau 1/.test(await cont.textContent()), 'partie en cours : le bouton principal dit « Continuer — niveau 1 »');
await cont.tap();
// La reprise passe par le récit du niveau : lisible et « En route » visible sans défiler.
await page.waitForSelector('.recit');
await settled(page, '.recit');
const go = page.getByRole('button', { name: 'En route' });
const gb = await go.boundingBox();
check(gb.y + gb.height <= 412 && gb.width >= 240 && gb.height >= 44, `« En route » visible sans défiler (${Math.round(gb.width)} × ${Math.round(gb.height)})`);
await targets(page, 'récit du niveau 1');
await go.tap();
await page.waitForFunction(() => window.__kevrage.state === 'play');
await page.waitForTimeout(2500);
check(!(await page.locator('#guide').isVisible()), 'après rechargement, la main ne revient pas');

// ——— 3. Échec : court, il dit pourquoi, se relance en un toucher ———
await page.evaluate(() => {
  const h = window.__kevrage.game.heroes[0];
  h.lives = 1;
  h.hp = 0;
  h.state = 'dead';
  h.respawn = 0;
});
await page.waitForSelector('.over');
await settled(page, '.over');
const why = (await page.getByTestId('pourquoi').textContent()).trim();
check(/^Plus de vies/.test(why) && why.length < 110, `K.O. expliqué en une phrase : « ${why} »`);
await readable(page, ['.pourquoi', '.over .b-ghost'], [ENCRE]);
await targets(page, 'écran K.O.');
await page.screenshot({ path: `${OUT}/53_grille_ko.png` });
await page.getByRole('button', { name: /Continuer/ }).tap();
await page.waitForFunction(() => window.__kevrage.state === 'play');
check(true, 'un toucher sur « Continuer » relance le combat');

// ——— 4. Victoire : titre, exploit nommé, éléments en file toutes les 300 ms, la suite en dernier ———
await page.evaluate(() => {
  const g = window.__kevrage.game;
  g.zoneIdx = g.stage.zones.length;
  g.camX = g.stage.length;
  window.__vide = setInterval(() => {
    for (const a of window.__kevrage.game?.actors ?? []) if (a.team === 'enemy' && a.state !== 'enter') { a.hp = 0; a.state = 'dead'; a.t = 5; }
  }, 100);
});
await page.waitForSelector('.resultats', { timeout: 30000 });
await page.evaluate(() => clearInterval(window.__vide));
const nextBtn = page.getByRole('button', { name: 'Niveau suivant' });
check(await nextBtn.isVisible(), 'le bouton « Niveau suivant » est là tout de suite (la célébration ne bloque pas la main)');
const ranks = await page.locator('.file > *').evaluateAll((els) => els.map((e) => Number(e.style.getPropertyValue('--i'))));
check(ranks.length >= 6 && ranks.every((r, i) => r === i), `${ranks.length} éléments en file, dans l'ordre`);
const lastDelay = await page.locator('.file > *').last().evaluate((e) => parseFloat(getComputedStyle(e).animationDelay));
check(Math.abs(lastDelay - (ranks.length - 1) * 0.3) < 0.01, `un élément toutes les 300 ms (dernier à ${lastDelay} s)`);
check((await page.locator('.file > *').last().getAttribute('data-testid')) === 'suite', 'la prochaine récompense arrive en dernier');
await settled(page, '.resultats');
const title = (await page.getByTestId('surtitre').textContent()).trim();
const perf = (await page.getByTestId('exploit').textContent()).trim();
const next = (await page.getByTestId('suite').textContent()).trim();
check(title.length > 8 && perf.length > 10, `victoire : « ${title} », « ${perf} »`);
check(/Débloqué : le niveau 2/.test(next), `prochaine récompense : « ${next} »`);
check((await page.locator('.resultats button', { hasText: 'Revanche' }).count()) === 0, 'pas de « Revanche » après une victoire');
await readable(page, ['.surtitre'], ACTION);
// Le coupon « suite » est teinté de turquoise à 20 % sur le papier.
await readable(page, ['.exploit', '.suite', '.res-outro', '.ligne span'], [PAPIER, [204, 234, 232]]);
await targets(page, 'fin de niveau');
const fits = await page.evaluate(() => { const ui = document.getElementById('ui'); return ui.scrollHeight <= ui.clientHeight + 1; });
check(fits, 'téléphone à l’horizontale : la fin de niveau tient dans l’écran sans défiler');
await page.screenshot({ path: `${OUT}/54_grille_victoire.png` });
await ctx.close();

// ——— 5. Mouvement réduit : pas de rebond ———
const calm = await phone({ width: 915, height: 412 });
const cp = await calm.newPage();
await cp.emulateMedia({ reducedMotion: 'reduce' });
await cp.goto(BASE);
await cp.waitForSelector('#titre');
const noBounce = await cp.getByTestId('principal').evaluate((e) => getComputedStyle(e).animationName);
check(noBounce === 'none', 'mouvement réduit : pas de rebond à l’accueil');
check(await cp.locator('.logo').evaluate((e) => getComputedStyle(e, '::before').animationName === 'none'), 'mouvement réduit : le repérage ne saute plus');
await calm.close();

await browser.close();
stopServer();
if (errors.length) {
  console.error('Erreurs dans la console :', errors.slice(0, 10));
  process.exit(1);
}
if (failed) {
  console.error(`ÉCHEC : ${failed} point(s) de la grille sous la barre`);
  process.exit(1);
}
console.log('✔ grille top 10 tenue');
process.exit(0);
