import '@fontsource/bebas-neue/400.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import './ui/style.css';
import './ui/affiche.css';
import { Audio } from './audio/audio';
import { Bot } from './bot/bot';
import { Input } from './input/input';
import { cadrage, regler, type Cadrage } from './render/cadre';
import { Renderer, type Images } from './render/renderer';
import { SaveStore } from './save/save';
import { VIEW_H, VIEW_W } from './sim/constants';
import { Game, grade, type GameOpts } from './sim/game';
import { STAGES } from './sim/stages';
import type { HeroId, Intent } from './sim/types';
import { clear, focusables, moveFocus } from './ui/dom';
import { endingScreen, overScreen, pauseScreen, resultsScreen } from './ui/flow';
import { controlsScreen, optionsScreen, storyScreen, titleScreen, type Api } from './ui/screens';
import { TouchControls } from './ui/touch';
import { Coach } from './ui/coach';
import { guideCompleted, guideStep } from './core/guide';
import { FixedStepper } from './core/stepper';
import { defeatLine, survivalLine } from './core/praise';
import { BOSSES } from './sim/enemies';
import { initNatif, isNative } from './native/natif';
import { installerAffiche } from './ui/affiche';

type State = 'menu' | 'play' | 'pause' | 'results' | 'over' | 'ending';
const BONUS = { S: 20000, A: 10000, B: 5000, C: 1000 } as const;
const ART_KEYS = ['titre', 'marche', 'port', 'metro', 'chantier', 'club', 'toit'];

const params = new URLSearchParams(location.search);
const BOT = params.get('bot') === '1';
const SPEED = Math.max(1, Math.min(60, Number(params.get('vitesse') ?? 1)));

class App implements Api {
  readonly save: SaveStore;
  readonly audio = new Audio();
  readonly input = new Input(window);
  readonly images: Images = {};
  readonly renderer: Renderer;
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly ui: HTMLElement;
  readonly touch: TouchControls;
  private cadre: Cadrage = cadrage(VIEW_W, VIEW_H, false);
  private cadreTactile = false;
  readonly coach: Coach;
  private sawTouch = false;
  state: State = 'menu';
  game: Game | null = null;
  bots: Bot[] = [];
  heroes: HeroId[] = ['ayo'];
  difficulty: 0 | 1 | 2 = 1;
  time = 0;
  private readonly stepper = new FixedStepper(4);
  private last = performance.now();
  private music = '';
  results: { stage: number; grade: string }[] = [];

  constructor() {
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    this.save = new SaveStore(storage);
    this.canvas = document.getElementById('jeu') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d', { alpha: false })!;
    this.ui = document.getElementById('ui')!;
    this.renderer = new Renderer(this.images);
    this.touch = new TouchControls(this.input, () => this.save.data.options.vibration);
    this.touch.onPause = () => this.pause();
    this.coach = new Coach(this.touch.root);
    document.getElementById('app')!.append(this.touch.root, this.coach.root);
    for (const k of ART_KEYS) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { this.images[k] = img; };
      img.src = this.artUrl(k);
    }
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'play' && !BOT) this.pause();
      this.audio.suspend(document.hidden);
    });
    const unlock = (): void => {
      this.audio.unlock();
      this.audio.setVolumes(this.save.data.options.music, this.save.data.options.sfx);
      if (this.music) this.audio.playMusic(this.music);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || this.sawTouch) return;
      this.sawTouch = true;
      this.updateTouch();
    });
    window.addEventListener('keydown', unlock);
    window.addEventListener('keydown', (e) => this.menuKeys(e));
    installerAffiche(document.documentElement);
    this.resize();
    this.applyOptions();
    this.title();
    requestAnimationFrame((t) => this.frame(t));
    document.getElementById('chargement')?.remove();
    if (BOT) this.startBot();
  }

  artUrl(key: string): string {
    return `${import.meta.env.BASE_URL}art/${key}.jpg`;
  }

  sfx(name: string): void {
    this.audio.play(name);
  }

  show(el: HTMLElement): void {
    clear(this.ui);
    this.ui.append(el);
    this.ui.classList.add('visible');
    setTimeout(() => {
      if (!this.ui.contains(document.activeElement)) focusables(this.ui)[0]?.focus();
    }, 30);
  }

  private hideUi(): void {
    clear(this.ui);
    this.ui.classList.remove('visible');
  }

  private setMusic(key: string): void {
    this.music = key;
    this.audio.playMusic(key);
  }

  title(): void {
    this.state = 'menu';
    this.game = null;
    this.touch.show(false);
    this.setMusic('titre');
    this.show(titleScreen(this));
  }

  applyOptions(): void {
    const o = this.save.data.options;
    this.audio.setVolumes(o.music, o.sfx);
    this.renderer.lowFx = o.lowFx;
    this.save.save();
    this.updateTouch();
  }

  /** Écran tactile : média « pointer: coarse », appli Android, ou un premier toucher reçu
   * (certains Android, dont l'émulateur, annoncent un pointeur fin). */
  private estTactile(): boolean {
    return this.sawTouch || isNative() || (window.matchMedia?.('(pointer: coarse)').matches ?? false);
  }

  private updateTouch(): void {
    const o = this.save.data.options.touch;
    const coarse = this.estTactile();
    if (coarse !== this.cadreTactile) {
      this.cadreTactile = coarse;
      this.resize();
    }
    this.touch.show(this.state === 'play' && (o === 'on' || (o === 'auto' && coarse)) && this.heroes.length === 1);
  }

  // ——— Parties ———

  /**
   * Bouton principal de l'accueil : niveau 1 tout de suite, avec le dernier héros choisi, sans la carte
   * de récit (le nom du niveau s'affiche en jeu) : un seul toucher avant le premier coup.
   */
  quickStart(): void {
    const o = this.save.data.options;
    this.startStory([o.hero], o.difficulty, 1, true);
  }

  startStory(heroes: HeroId[], diff: 0 | 1 | 2, stage: number, direct = false): void {
    if (heroes.length === 1) this.save.data.options.hero = heroes[0];
    this.heroes = heroes;
    this.difficulty = diff;
    this.save.data.stats.games++;
    this.save.data.run = { stage, heroes, difficulty: diff, carry: heroes.map(() => ({ lives: [5, 3, 2][diff], score: 0, rage: 0 })) };
    this.save.save();
    if (direct) this.launch({ mode: 'histoire', stage });
    else this.storyIntro(stage);
  }

  continueRun(): void {
    const r = this.save.data.run;
    if (!r) return this.title();
    this.heroes = r.heroes;
    this.difficulty = r.difficulty;
    this.storyIntro(r.stage);
  }

  private storyIntro(stage: number): void {
    if (BOT) return this.launch({ mode: 'histoire', stage });
    this.setMusic('titre');
    this.show(storyScreen(this, stage, () => this.launch({ mode: 'histoire', stage })));
  }

  startSurvival(heroes: HeroId[], diff: 0 | 1 | 2): void {
    if (heroes.length === 1) this.save.data.options.hero = heroes[0];
    this.heroes = heroes;
    this.difficulty = diff;
    this.save.data.stats.games++;
    this.launch({ mode: 'survie', stage: 1 });
  }

  private launch(o: { mode: GameOpts['mode']; stage: number }): void {
    const run = this.save.data.run;
    const seed = Number(params.get('graine') ?? Math.floor(Math.random() * 1e9));
    this.game = new Game({
      mode: o.mode, stage: o.stage, heroes: this.heroes, seed: seed + o.stage, difficulty: this.difficulty,
      carry: o.mode === 'histoire' && run ? run.carry : undefined,
    });
    this.bots = BOT ? this.heroes.map((_, i) => new Bot(i)) : [];
    this.input.players = this.heroes.length;
    this.state = 'play';
    this.hideUi();
    this.updateTouch();
    this.setMusic(o.mode === 'survie' ? 'boss' : STAGES[o.stage - 1].key);
  }

  private startBot(): void {
    const heroes = (params.get('heros') ?? 'ayo').split(',').filter((x): x is HeroId => x === 'ayo' || x === 'bassek' || x === 'lina');
    const stage = Number(params.get('niveau') ?? 1);
    if (params.get('mode') === 'survie') this.startSurvival(heroes.length ? heroes : ['ayo'], 1);
    else this.startStory(heroes.length ? heroes : ['ayo'], Number(params.get('diff') ?? 1) as 0 | 1 | 2, stage);
  }

  pause(): void {
    if (this.state !== 'play') return;
    this.state = 'pause';
    this.touch.show(false);
    this.showPause();
  }

  private showPause(): void {
    this.show(pauseScreen(this, () => this.resume(), () => this.show(controlsScreen(this, () => this.showPause())), () => this.show(optionsScreen(this, () => this.showPause())), () => this.title()));
  }

  resume(): void {
    if (this.state !== 'pause') return;
    this.state = 'play';
    this.hideUi();
    this.input.clear();
    this.updateTouch();
  }

  // ——— Boucle ———

  private resize(): void {
    const ww = window.innerWidth;
    const wh = window.innerHeight;
    const c = cadrage(ww, wh, this.estTactile());
    this.cadre = c;
    regler(c);
    this.renderer.tactile = this.estTactile();
    const { cw, ch } = c;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = `${cw}px`;
    this.canvas.style.height = `${ch}px`;
    this.canvas.width = Math.floor(cw * dpr);
    this.canvas.height = Math.floor(ch * dpr);
    this.ctx.imageSmoothingQuality = 'high';
  }

  private frame(now: number): void {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.time++;
    const g = this.game;
    if (this.state === 'play' && g) {
      let steps = 0;
      const want = BOT ? SPEED : this.stepper.advance(dt);
      while (steps < want && this.state === 'play') {
        this.step(g);
        steps++;
      }
    } else if (this.state === 'menu' && this.input.anyPressed) {
      const m = this.input.menu();
      if (m.dy) moveFocus(this.ui, m.dy);
      if (m.dx && this.ui.querySelector('.cartes')) moveFocus(this.ui, m.dx);
    }
    if (this.state !== 'play') this.coach.set(null, false);
    if (g && this.state !== 'menu') {
      const s = this.canvas.width / this.cadre.vw;
      this.ctx.setTransform(s, 0, 0, s, this.cadre.ox * s, 0);
      this.renderer.draw(this.ctx, g, this.time);
    } else {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.fillStyle = '#0b0710';
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  private step(g: Game): void {
    const intents: Intent[] = g.heroes.map((_, i) => {
      if (BOT) return this.bots[i].intent(g);
      const it = this.input.intent(i);
      if (it.pause) this.pause();
      return it;
    });
    if (this.state !== 'play') return;
    if (!BOT) this.guide(g, intents[0]);
    g.step(intents);
    this.renderer.feed(g);
    this.handleEvents(g);
    this.save.data.stats.playTime++;
    const p = g.heroes[0];
    this.touch.setRageReady(!!p && p.rage >= 100);
    if (g.phase === 'boss' && this.music !== 'boss') this.setMusic('boss');
    if (g.phase === 'clear' && g.phaseT > (BOT ? 60 : 200)) this.stageCleared(g);
    else if (g.phase === 'over' && g.phaseT > 90) this.gameOver(g);
  }

  /** Premier geste guidé : la main suit l'étape, et s'en va pour de bon au premier coup donné à portée. */
  private guide(g: Game, it: Intent): void {
    const s = this.save.data;
    const step = guideStep(g, s.tutorialDone);
    if (guideCompleted(step, it.attack)) {
      s.tutorialDone = true;
      this.save.save();
      this.coach.set(null, false);
      return;
    }
    this.coach.set(step, this.touch.root.classList.contains('visible'));
  }

  private handleEvents(g: Game): void {
    for (const e of g.events) {
      if (e.type === 'sfx') this.sfx(e.name);
      else if (e.type === 'pickup') this.sfx('pickup');
      else if (e.type === 'break') this.sfx(e.kind === 'verre' ? 'verre' : 'break');
      else if (e.type === 'ko') {
        this.save.data.stats.kos++;
        if (e.boss) this.sfx('ko');
      } else if (e.type === 'go') this.sfx('go');
      else if (e.type === 'hit' && e.team === 'hero' && this.save.data.options.vibration && !BOT) navigator.vibrate?.(30);
    }
  }

  private stageCleared(g: Game): void {
    const s = this.save.data;
    const gr = grade(g.stats, g.stage);
    const bonus = BONUS[gr];
    for (const hh of g.heroes) hh.score += bonus;
    const score = g.heroes.reduce((a, hh) => a + hh.score, 0);
    const prev = s.progress.stages[g.stage.id];
    const record = !prev || score > prev.score;
    if (record) s.progress.stages[g.stage.id] = { score, grade: gr, time: g.stats.time };
    s.stats.maxCombo = Math.max(s.stats.maxCombo, g.stats.maxCombo);
    s.progress.unlocked = Math.max(s.progress.unlocked, Math.min(6, g.stage.id + 1));
    const carry = g.heroes.map((hh) => ({ lives: Math.max(1, hh.lives), score: hh.score, rage: hh.rage }));
    const last = g.stage.id >= STAGES.length;
    s.run = last ? null : { stage: g.stage.id + 1, heroes: this.heroes, difficulty: this.difficulty, carry };
    if (last) for (const id of this.heroes) s.progress.cleared[id] = true;
    this.save.save();
    this.results.push({ stage: g.stage.id, grade: gr });
    this.state = 'results';
    this.touch.show(false);
    const next = (): void => (last ? this.ending(score, 'histoire') : this.storyIntro(g.stage.id + 1));
    if (BOT) return next();
    this.show(resultsScreen(this, { stage: g.stage, stats: g.stats, grade: gr, score, bonus, record, heroes: this.heroes }, next));
  }

  private gameOver(g: Game): void {
    this.state = 'over';
    this.touch.show(false);
    if (g.survival) {
      const score = g.heroes.reduce((a, hh) => a + hh.score, 0);
      const s = this.save.data.progress;
      const best = s.survivalWave;
      s.survivalBest = Math.max(s.survivalBest, score);
      s.survivalWave = Math.max(s.survivalWave, g.survivalWave);
      this.save.save();
      return this.ending(score, 'survie', `Vague ${g.survivalWave} atteinte`, survivalLine(g.survivalWave, best));
    }
    const boss = g.boss && g.boss.state !== 'dead' ? g.boss : null;
    const why = defeatLine({
      stageName: g.stage.name,
      bossName: boss ? BOSSES[boss.kind]?.name ?? null : null,
      bossHpRatio: boss ? boss.hp / boss.maxHp : 0,
      enemiesLeft: g.enemies.length,
    });
    this.show(overScreen(this, why, () => {
      this.save.data.stats.continues++;
      g.continueGame();
      this.state = 'play';
      this.hideUi();
      this.updateTouch();
    }, () => {
      this.save.data.run = null;
      this.save.save();
      this.title();
    }));
  }

  private ending(score: number, mode: 'histoire' | 'survie', extra = '', why = ''): void {
    this.state = 'ending';
    this.setMusic('fin');
    const record = (name: string): void => {
      this.save.addScore(name, score, this.heroes[0], mode);
      this.save.save();
    };
    const done = (name: string): void => {
      record(name);
      this.title();
    };
    // La survie finit toujours par une défaite : la revanche se lance en un toucher.
    const again = mode === 'survie' ? (name: string): void => {
      record(name);
      this.startSurvival(this.heroes, this.difficulty);
    } : undefined;
    if (BOT) (window as unknown as { __fin: boolean }).__fin = true;
    this.show(endingScreen(this, { heroes: this.heroes, score, mode, extra, why }, done, again));
  }


  private menuKeys(e: KeyboardEvent): void {
    if (this.state === 'play') return;
    if (e.key === 'ArrowDown') { moveFocus(this.ui, 1); e.preventDefault(); }
    if (e.key === 'ArrowUp') { moveFocus(this.ui, -1); e.preventDefault(); }
    if ((e.key === 'Escape') && this.state === 'pause') this.resume();
  }
}

const app = new App();
(window as unknown as { __kevrage: App }).__kevrage = app;
initNatif(app);

