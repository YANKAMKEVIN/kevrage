/**
 * Parcours complet de l'appli Android de KEVRAGE sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage en paysage, visuels et polices embarqués,
 * pont natif, menus au doigt, partie lancée, joystick et boutons tactiles, bouton retour,
 * arrière-plan, cadence d'images, abandon puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const state = (page) =>
  page.evaluate(() => {
    const a = window.__kevrage;
    const h = a.game?.heroes[0];
    return { state: a.state, stage: a.game?.stage.id, phase: a.game?.phase, x: h?.x, hp: h?.hp };
  });

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => !!window.__kevrage && !!document.getElementById('titre'), 30000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  check(await page.evaluate(() => innerWidth > innerHeight), 'appli en paysage (beat’em up tenu à l’horizontale)');
  const artOk = await page
    .waitForFunction(() => performance.getEntriesByType('resource').some((e) => /\/art\/titre\.jpg$/.test(e.name)), null, { timeout: 30000 })
    .then(() => true, () => false);
  check(artOk, 'affiche peinte embarquée et chargée');
  await page.evaluate(() => document.fonts.ready);
  check(await page.evaluate(() => document.fonts.check('20px "Bebas Neue"') && [...document.fonts].some((f) => f.family.includes('Bebas') && f.status === 'loaded')), 'polices embarquées chargées (hors ligne)');
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVRAGE natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'aucun débordement horizontal');
  await shot('1-titre');

  // Menus au doigt : Histoire, puis le bouton retour revient au titre.
  await tapOn(page, 'text=Histoire');
  await until(page, 'choix du héros au toucher de « Histoire »', () => !!document.querySelector('.selection'));
  await back();
  if (await until(page, 'retour depuis le choix du héros : écran titre', () => !!document.getElementById('titre'), 8000)) check(true, 'retour depuis le choix du héros : écran titre');
  else await diag('retour depuis le choix du héros');

  // Partie lancée au doigt
  await tapOn(page, 'text=Histoire');
  await until(page, 'choix du héros', () => !!document.querySelector('.selection'));
  await shot('2-selection');
  await tapOn(page, 'text=Combattre');
  await until(page, 'récit du niveau', () => !!document.querySelector('.recit'));
  await tapOn(page, 'text=En route');
  if (!(await until(page, 'la partie démarre', () => window.__kevrage.state === 'play' && !!window.__kevrage.game, 30000))) throw new Error('la partie n’a pas démarré');
  check(await page.evaluate(() => document.getElementById('tactile')?.classList.contains('visible')), 'joystick et boutons tactiles affichés');

  // Joystick : glisser vers la droite fait avancer le héros. Pendant l'annonce du niveau (phase
  // « intro », 90 pas de simulation) les commandes sont bloquées par la règle du jeu ; sur l'émulateur
  // à 3-5 images/s, elle dure 5 à 8 s réelles : on attend donc que le combat commence vraiment.
  if (!(await until(page, 'fin de l’annonce du niveau', () => window.__kevrage.game?.phase !== 'intro', 30000))) await diag('annonce du niveau');
  const before = await state(page);
  const z = await page.evaluate(() => {
    const r = document.querySelector('.t-zone').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, d: Math.min(r.width, r.height) * 0.35 };
  });
  const a = await screenPoint(page, z.x, z.y);
  const b = await screenPoint(page, z.x + z.d, z.y);
  await sh(`input swipe ${a.x} ${a.y} ${b.x} ${b.y} 2500`);
  const after = await state(page);
  check(after.x > before.x + 1, `le joystick fait avancer le héros (x ${before.x?.toFixed(0)} → ${after.x?.toFixed(0)})`);
  // Bouton FRAPPE au doigt
  for (let i = 0; i < 3; i++) await tapOn(page, '.t-attack');
  check((await state(page)).state === 'play', 'boutons tactiles : la partie continue');
  await shot('3-partie');

  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en partie : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);

  // DIAGNOSTIC TEMPORAIRE : où passe le temps d'une image sur l'émulateur ?
  {
    const info = await page.evaluate(() => { const c = document.getElementById('jeu'); return { dpr: devicePixelRatio, w: innerWidth, h: innerHeight, cw: c.width, ch: c.height, ua: navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] }; });
    console.log('DIAG info', JSON.stringify(info));
    const P = await page.evaluate(() => new Promise((res) => { const a = window.__kevrage; const orig = a.frame; let tot = 0, n = 0; a.frame = function (...x) { const t = performance.now(); orig.apply(this, x); a.ctx.getImageData(0, 0, 1, 1); tot += performance.now() - t; n++; }; setTimeout(() => { a.frame = orig; res({ n, ms: tot / Math.max(1, n) }); }, 3000); }));
    console.log('DIAG frame JS+flush ms/image', JSON.stringify(P));
    const R = await page.evaluate(() => new Promise((res) => { const r = window.__kevrage.renderer; const a = window.__kevrage; const orig = r.draw; let tot = 0, n = 0; r.draw = function (...x) { const t = performance.now(); orig.apply(this, x); a.ctx.getImageData(0, 0, 1, 1); tot += performance.now() - t; n++; }; setTimeout(() => { r.draw = orig; res({ n, ms: tot / Math.max(1, n) }); }, 3000); }));
    console.log('DIAG draw+flush ms/image', JSON.stringify(R));
    const variant = async (nom, on, off) => { await page.evaluate(on); await sleep(800); const f = await measureFps(page); await page.evaluate(off); console.log(`DIAG fps ${nom}: ${f.toFixed(1)}`); };
    await variant('normal', '0', '0');
    await variant('sans dessin du canvas', 'window.__o = window.__kevrage.renderer.draw; window.__kevrage.renderer.draw = () => {}', 'window.__kevrage.renderer.draw = window.__o');
    await variant('sans HUD ni tactile', 'document.querySelectorAll("#ui, #tactile, .coach").forEach(e => e.style.visibility = "hidden")', 'document.querySelectorAll("#ui, #tactile, .coach").forEach(e => e.style.visibility = "")');
    await variant('canvas caché', 'document.getElementById("jeu").style.visibility = "hidden"', 'document.getElementById("jeu").style.visibility = ""');
    await variant('canvas demi-résolution', 'window.__c = document.getElementById("jeu"); window.__cw = window.__c.width; window.__ch = window.__c.height; window.__c.width >>= 1; window.__c.height >>= 1', 'window.__c.width = window.__cw; window.__c.height = window.__ch');
    await variant('rAF seul (boucle du jeu coupée)', 'window.__f = window.__kevrage.frame; window.__kevrage.frame = () => {}; (function l() { requestAnimationFrame(l); })()', 'window.__kevrage.frame = window.__f');
  }

  // Bouton retour du téléphone : pause, puis reprise
  await back();
  if (await until(page, 'retour en partie : pause', () => window.__kevrage.state === 'pause' && !!document.querySelector('.pause'), 8000)) check(true, "retour en partie : pause (l'appli ne se ferme pas)");
  else await diag(`état après retour : ${JSON.stringify(await state(page))}`);
  await shot('4-pause');
  await back();
  if (await until(page, 'retour en pause : reprise', () => window.__kevrage.state === 'play', 8000)) check(true, 'retour en pause : la partie reprend');

  // Arrière-plan (bouton accueil) puis retour dans l'appli
  await homeAndBack();
  await page.waitForFunction(() => window.__kevrage.state === 'pause', null, { timeout: 10000 }).catch(() => {});
  const bg = await state(page);
  if (!check(bg.state === 'pause' && bg.stage === 1, `après un passage en arrière-plan : partie conservée, en pause (${JSON.stringify(bg)})`)) await diag('après accueil');

  // Abandon depuis la pause, puis sortie par le bouton retour
  if ((await state(page)).state !== 'pause') await back();
  await until(page, 'pause avant d’abandonner', () => !!document.querySelector('.pause'), 8000);
  await tapOn(page, 'text=Abandonner');
  await until(page, 'retour au titre après abandon', () => !!document.getElementById('titre'), 15000);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (e) {
  error = e;
}
await finish(error);
