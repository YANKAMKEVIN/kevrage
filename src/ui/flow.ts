import type { StageStats } from '../sim/game';
import { HEROES } from '../sim/heroes';
import type { StageDef } from '../sim/stages';
import type { HeroId } from '../sim/types';
import { fmtTime, h } from './dom';
import { heroCanvas, type Api } from './screens';
import { ATTACKS } from '../render/poses';
import { nextReward, performanceLine, victoryTitle } from '../core/praise';
import { mention } from './affiche';

const btn = (label: string, onclick: () => void, cls = ''): HTMLButtonElement => h('button', { class: `b ${cls}`, onclick: () => onclick() }, label);

const focusFirst = (el: HTMLElement): HTMLElement => {
  setTimeout(() => (el.querySelector('.b-main') as HTMLElement | null)?.focus(), 60);
  return el;
};

export const pauseScreen = (api: Api, resume: () => void, controls: () => void, options: () => void, quit: () => void): HTMLElement =>
  focusFirst(h('section', { class: 'ecran pause' },
    mention('Pause'),
    h('h2', {}, 'Entracte'),
    h('nav', { class: 'menu' },
      btn('Reprendre', () => { api.sfx('valider'); resume(); }, 'b-main'),
      btn('Commandes', () => { api.sfx('menu'); controls(); }),
      btn('Options', () => { api.sfx('menu'); options(); }),
      btn('Abandonner la partie', () => { api.sfx('menu'); quit(); }, 'b-ghost'),
    ),
  ));

export interface ResultData {
  stage: StageDef;
  stats: StageStats;
  grade: 'S' | 'A' | 'B' | 'C';
  score: number;
  bonus: number;
  record: boolean;
  heroes: HeroId[];
}

/** Élément qui arrive en file : un toutes les 300 ms (délai nul si l'on réduit les animations). */
const inLine = <T extends HTMLElement>(el: T, i: number): T => {
  el.style.setProperty('--i', String(i));
  return el;
};

export const resultsScreen = (api: Api, r: ResultData, next: () => void): HTMLElement => {
  const line = (k: string, v: string): HTMLElement => h('div', { class: 'ligne' }, h('span', {}, k), h('b', {}, v));
  const items: HTMLElement[] = [
    h('div', { class: 'surtitre', 'data-testid': 'surtitre' }, `${victoryTitle(r.stage.id, r.score)} · niveau ${r.stage.id}`),
    h('div', {}, h('h2', {}, r.stage.name), h('p', { class: 'res-outro' }, r.stage.outro)),
    h('p', { class: 'exploit', 'data-testid': 'exploit' }, performanceLine(r.stats, r.stage, r.grade)),
    h('div', { class: 'res-stats' },
      line('Temps', fmtTime(r.stats.time)),
      line('Adversaires K.O.', String(r.stats.kos)),
      line('Meilleur enchaînement', `${r.stats.maxCombo} coups`),
      line('Dégâts encaissés', String(Math.round(r.stats.damageTaken))),
    ),
    h('div', { class: 'res-stats' }, line('Bonus de rang', `+${r.bonus.toLocaleString('fr-FR')}`), line('Score', r.score.toLocaleString('fr-FR'))),
    h('div', { class: `rang-grand r-${r.grade}`, 'aria-label': `Rang ${r.grade}` }, r.grade),
  ];
  if (r.record) items.push(h('div', { class: 'nouveau' }, '★ Nouveau record de niveau !'));
  items.push(h('p', { class: 'suite', 'data-testid': 'suite' }, nextReward(r.stage, r.stats, r.grade)));
  return focusFirst(h('section', { class: 'ecran resultats' },
    h('div', { class: 'res-heros' }, ...r.heroes.map((id, i) => heroCanvas(id, i, 170, ATTACKS.uppercut.hit))),
    h('div', { class: 'res-boite feuille' },
      h('div', { class: 'file' }, ...items.map(inLine)),
      // Le bouton est là tout de suite : la célébration ne bloque jamais la main.
      h('div', { class: 'actions' }, btn(r.stage.id < 6 ? 'Niveau suivant' : 'Voir la fin', () => { api.sfx('valider'); next(); }, 'b-main')),
    ),
  ));
};

export const overScreen = (api: Api, why: string, cont: () => void, quit: () => void): HTMLElement => {
  let n = 9;
  const count = h('div', { class: 'compte', 'aria-label': 'Secondes pour continuer' }, String(n));
  const el = h('section', { class: 'ecran over' },
    mention('Coupez !'),
    h('h2', {}, 'K.O.'),
    h('p', { class: 'pourquoi', 'data-testid': 'pourquoi' }, why),
    count,
    h('nav', { class: 'menu' },
      btn('Continuer (score ÷ 2)', () => { clearInterval(timer); api.sfx('valider'); cont(); }, 'b-main'),
      btn('Abandonner', () => { clearInterval(timer); quit(); }, 'b-ghost'),
    ),
  );
  const timer = window.setInterval(() => {
    n--;
    count.textContent = String(Math.max(0, n));
    if (n <= 0) {
      clearInterval(timer);
      quit();
    }
  }, 1000);
  return focusFirst(el);
};

export interface EndingData {
  heroes: HeroId[];
  score: number;
  mode: 'histoire' | 'survie';
  /** Titre de la fin de survie (« Vague N atteinte »). */
  extra: string;
  /** Fin de survie : la vague comparée au record. */
  why: string;
}

export const endingScreen = (api: Api, e: EndingData, done: (name: string) => void, again?: (name: string) => void): HTMLElement => {
  const input = h('input', { class: 'nom', maxlength: 10, value: 'KEV', 'aria-label': 'Ton nom' });
  const name = (): string => input.value.trim().toUpperCase() || 'KEV';
  const names = e.heroes.map((id) => HEROES[id].name).join(' et ');
  const story = e.mode === 'histoire';
  const el = h('section', { class: `ecran fin ${e.mode}` },
    h('div', { class: 'recit-fond', style: `background-image:url(${api.artUrl(story ? 'titre' : 'toit')})` }),
    h('div', { class: 'recit-boite feuille' },
      h('div', { class: 'recit-num' }, story ? 'Épilogue' : 'Fin de la survie'),
      h('h2', {}, story ? 'La ville se rallume' : e.extra),
      story
        ? h('p', {}, `Le masque du Baron se fend. La Marée se libère et, quartier après quartier, Néo-Wouri se rallume. Au marché, Ndem rouvre son étal ; au port, les grues se remettent à chanter. ${names} ${e.heroes.length > 1 ? 'regardent' : 'regarde'} l’aube monter sur la baie. La pluie, enfin, sent le matin.`)
        : h('p', { 'data-testid': 'pourquoi' }, `Les vagues du Syndicat ont fini par te submerger. ${e.why}`),
      h('div', { class: 'score-final' }, e.score.toLocaleString('fr-FR')),
      h('label', { class: 'opt' }, h('span', {}, 'Ton nom pour le tableau des records'), input),
      h('div', { class: 'actions' },
        again ? btn('Revanche', () => { api.sfx('valider'); again(name()); }, 'b-main') : null,
        btn('Enregistrer', () => { api.sfx('valider'); done(name()); }, again ? '' : 'b-main'),
      ),
      story ? h('p', { class: 'credits' }, 'KEVRAGE — conçu et développé avec Claude pour Kevin. Mode Survie débloqué !') : null,
    ),
  );
  return focusFirst(el);
};
