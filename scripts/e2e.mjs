/**
 * Parcours complet dans un vrai navigateur :
 * menus, partie au clavier, pause, partie entière jouée par le bot (6 niveaux + fin),
 * sauvegarde relue après rechargement, mode survie, et interface tactile sur téléphone.
 * Usage : npm run build && npm run e2e   (captures dans captures-e2e/)
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const OUT = process.env.OUT ?? 'captures-e2e';
const PORT = Number(process.env.PORT ?? 4181);
mkdirSync(OUT, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true });
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill(); } };
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const BASE = `http://localhost:${PORT}/`;

const launch = {};
if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launch);
const errors = [];
const fail = async (msg) => {
  console.error('ÉCHEC :', msg);
  await browser.close();
  stopServer();
  process.exit(1);
};
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text());
  });
};
const shot = async (page, name) => {
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('📸', name);
};
const st = (page) => page.evaluate(() => {
  const a = window.__kevrage;
  const g = a.game;
  return { state: a.state, stage: g?.stage.id, phase: g?.phase, boss: !!g?.boss, wave: g?.survivalWave, fin: !!window.__fin, hp: g?.heroes[0]?.hp };
});

// ——— 1. Menus et partie au clavier (bureau) ———
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
watch(page);
await page.goto(BASE);
await page.waitForSelector('#titre');
await page.waitForTimeout(1200);
await shot(page, '01_titre');
await page.click('text=Histoire');
await page.waitForSelector('.selection');
await page.click('[data-hero="lina"]');
await shot(page, '02_selection');
await page.click('text=Combattre');
await page.waitForSelector('.recit');
await shot(page, '03_recit');
await page.click('text=En route');
await page.waitForTimeout(2200);
// Quelques coups au clavier.
await page.keyboard.down('KeyD');
await page.waitForTimeout(900);
await page.keyboard.up('KeyD');
for (let i = 0; i < 6; i++) {
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(90);
}
let s = await st(page);
if (s.state !== 'play' || s.stage !== 1) await fail('la partie ne tourne pas : ' + JSON.stringify(s));
await shot(page, '04_jeu_clavier');
await page.keyboard.press('Escape');
await page.waitForSelector('.pause');
await shot(page, '05_pause');
await page.click('text=Reprendre');
s = await st(page);
if (s.state !== 'play') await fail('reprise impossible');
// La partie en cours est sauvegardée : après rechargement, « Continuer » est proposé.
await page.reload();
await page.waitForSelector('#titre');
if (!(await page.locator('text=Continuer — niveau 1').count())) await fail('pas de bouton Continuer après rechargement');
await ctx.close();

// ——— 2. Partie complète par le bot, dans le navigateur ———
const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const bot = await ctx2.newPage();
watch(bot);
await bot.goto(`${BASE}?bot=1&vitesse=${process.env.VITESSE ?? 12}&graine=11&heros=bassek`);
const seen = new Set();
const t0 = Date.now();
let zoomMax = 1;
for (;;) {
  s = await st(bot);
  // Caméra de combat : l'image se resserre sur la mêlée pendant les combats.
  zoomMax = Math.max(zoomMax, await bot.evaluate(() => window.__kevrage.renderer.vue?.zoom ?? 1));
  if (s.fin) break;
  if (Date.now() - t0 > 20 * 60 * 1000) await fail('délai dépassé ' + JSON.stringify(s));
  if (s.state === 'over') await fail('le bot a perdu dans le navigateur ' + JSON.stringify(s));
  if (s.state === 'play' && s.phase === 'play' && !seen.has(`j${s.stage}`)) {
    await bot.waitForTimeout(1500);
    seen.add(`j${s.stage}`);
    await shot(bot, `1${s.stage}_niveau${s.stage}`);
  }
  if (s.state === 'play' && s.phase === 'boss' && !seen.has(`b${s.stage}`)) {
    await bot.waitForTimeout(900);
    seen.add(`b${s.stage}`);
    await shot(bot, `2${s.stage}_boss${s.stage}`);
  }
  await bot.waitForTimeout(150);
}
await shot(bot, '30_fin');
if (zoomMax < 1.15) await fail(`la caméra de combat ne resserre jamais l'image (zoom max ${zoomMax.toFixed(2)})`);
console.log(`✔ caméra de combat : zoom jusqu'à ×${zoomMax.toFixed(2)} pendant les combats`);
const saved = await bot.evaluate(() => window.__kevrage.save.data.progress);
if (saved.unlocked !== 6 || !saved.cleared.bassek) await fail('progression non sauvegardée ' + JSON.stringify(saved));
console.log(`✔ histoire terminée par le bot en ${Math.round((Date.now() - t0) / 1000)} s réelles`);
await bot.fill('input.nom', 'BOT');
await bot.click('text=Enregistrer');
await bot.waitForSelector('#titre');
await bot.click('text=Records');
await bot.waitForSelector('.records');
if (!(await bot.locator('td', { hasText: 'BOT' }).count())) await fail('score absent des records');
await shot(bot, '31_records');
await ctx2.close();

// ——— 3. Mode survie ———
const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const surv = await ctx3.newPage();
watch(surv);
await surv.goto(`${BASE}?bot=1&vitesse=8&graine=4&heros=ayo&mode=survie`);
await surv.waitForFunction(() => (window.__kevrage.game?.survivalWave ?? 0) >= 3, null, { timeout: 120000 });
await shot(surv, '32_survie');
await ctx3.close();

// ——— 4. Téléphone en paysage, commandes tactiles ———
const phone = await browser.newContext({ ...devices['iPhone 13 landscape'] });
const mob = await phone.newPage();
watch(mob);
await mob.goto(BASE);
await mob.waitForSelector('#titre');
await mob.waitForTimeout(1000);
await shot(mob, '40_mobile_titre');
await mob.tap('text=Histoire');
await mob.waitForSelector('.selection');
await shot(mob, '41_mobile_selection');
// Les trois bustes peints sont là, et tout l'écran tient sans défiler : Combattre est visible.
const sel = await mob.evaluate(() => {
  const arts = [...document.querySelectorAll('[data-testid=portrait]')].map((e) => getComputedStyle(e).backgroundImage);
  const go = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Combattre').getBoundingClientRect();
  return { arts, goBottom: go.bottom, vh: window.innerHeight };
});
if (sel.arts.length !== 3 || sel.arts.some((a) => !a.includes('titre'))) await fail(`portraits de sélection absents (${sel.arts.length})`);
if (sel.goBottom > sel.vh) await fail(`bouton Combattre hors écran sur téléphone (${Math.round(sel.goBottom)} > ${sel.vh})`);
await mob.tap('text=Combattre');
await mob.tap('text=En route');
await mob.waitForTimeout(2000);
const touchVisible = await mob.evaluate(() => document.getElementById('tactile')?.classList.contains('visible'));
if (!touchVisible) await fail('commandes tactiles absentes sur téléphone');
const box = await mob.locator('.t-attack').boundingBox();
for (let i = 0; i < 4; i++) {
  await mob.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await mob.waitForTimeout(120);
}
await shot(mob, '42_mobile_jeu');
// Bitume mouillé : au niveau 1 sous la pluie, le héros se reflète sous ses pieds.
const reflets = await mob.evaluate(() => window.__kevrage.renderer.reflets);
if (!(reflets >= 1)) await fail(`aucun reflet de combattant dans le bitume mouillé (${reflets})`);
console.log(`✔ bitume mouillé : ${reflets} reflet(s) de combattants sous la pluie`);
// Plein écran : sur un téléphone 19,5:9 en paysage, le jeu prend toute la largeur (pas de bandes vides).
const plein = await mob.evaluate(() => {
  const r = document.getElementById('jeu').getBoundingClientRect();
  return { w: r.width, h: r.height, ww: innerWidth, wh: innerHeight };
});
if (plein.w < plein.ww - 2 || plein.h < plein.wh - 2) await fail('le jeu ne remplit pas l\'écran du téléphone ' + JSON.stringify(plein));
console.log(`✔ plein écran sur téléphone (${Math.round(plein.w)} × ${Math.round(plein.h)})`);
const fps = await mob.evaluate(() => new Promise((res) => {
  let n = 0;
  const t0 = performance.now();
  const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); };
  requestAnimationFrame(f);
}));
console.log(`📱 téléphone : ${Math.round(fps)} images/s en jeu`);
if (fps < 20) await fail(`trop peu d'images/s sur téléphone (${Math.round(fps)})`);
await phone.close();

await browser.close();
stopServer();
if (errors.length) {
  console.error('Erreurs dans la console :', errors.slice(0, 10));
  process.exit(1);
}
console.log('✔ parcours e2e réussi');
process.exit(0);
