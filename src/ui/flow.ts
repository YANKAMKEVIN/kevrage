import type { StageStats } from '../sim/game';
import { HEROES } from '../sim/heroes';
import type { StageDef } from '../sim/stages';
import type { HeroId } from '../sim/types';
import { fmtTime, h } from './dom';
import { heroCanvas, type Api } from './screens';
import { ATTACKS } from '../render/poses';

const btn = (label: string, onclick: () => void, cls = ''): HTMLButtonElement => h('button', { class: `b ${cls}`, onclick: () => onclick() }, label);

const focusFirst = (el: HTMLElement): HTMLElement => {
  setTimeout(() => (el.querySelector('.b-main') as HTMLElement | null)?.focus(), 60);
  return el;
};

export const pauseScreen = (api: Api, resume: () => void, controls: () => void, options: () => void, quit: () => void): HTMLElement =>
  focusFirst(h('section', { class: 'ecran pause' },
    h('h2', {}, 'Pause'),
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

export const resultsScreen = (api: Api, r: ResultData, next: () => void): HTMLElement => {
  const line = (k: string, v: string): HTMLElement => h('div', { class: 'ligne' }, h('span', {}, k), h('b', {}, v));
  return focusFirst(h('section', { class: 'ecran resultats' },
    h('div', { class: 'res-heros' }, ...r.heroes.map((id, i) => heroCanvas(id, i, 170, ATTACKS.uppercut.hit))),
    h('div', { class: 'res-boite' },
      h('div', { class: 'recit-num' }, `Niveau ${r.stage.id} terminé`),
      h('h2', {}, r.stage.name),
      h('p', { class: 'res-outro' }, r.stage.outro),
      line('Temps', fmtTime(r.stats.time)),
      line('Adversaires K.O.', String(r.stats.kos)),
      line('Meilleur enchaînement', `${r.stats.maxCombo} coups`),
      line('Dégâts encaissés', String(Math.round(r.stats.damageTaken))),
      line('Bonus de rang', `+${r.bonus.toLocaleString('fr-FR')}`),
      line('Score', r.score.toLocaleString('fr-FR')),
      h('div', { class: `rang-grand r-${r.grade}` }, r.grade),
      r.record ? h('div', { class: 'nouveau' }, 'Nouveau record de niveau !') : null,
      h('div', { class: 'actions' }, btn(r.stage.id < 6 ? 'Niveau suivant' : 'Voir la fin', () => { api.sfx('valider'); next(); }, 'b-main')),
    ),
  ));
};

export const overScreen = (api: Api, cont: () => void, quit: () => void): HTMLElement => {
  let n = 9;
  const count = h('div', { class: 'compte' }, String(n));
  const el = h('section', { class: 'ecran over' },
    h('h2', {}, 'K.O.'),
    h('p', {}, 'Néo-Wouri compte encore sur toi.'),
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

export const endingScreen = (api: Api, heroes: HeroId[], score: number, mode: 'histoire' | 'survie', extra: string, done: (name: string) => void): HTMLElement => {
  const input = h('input', { class: 'nom', maxlength: 10, value: 'KEV', 'aria-label': 'Ton nom' });
  const names = heroes.map((id) => HEROES[id].name).join(' et ');
  const el = h('section', { class: `ecran fin ${mode}` },
    h('div', { class: 'recit-fond', style: `background-image:url(${api.artUrl(mode === 'histoire' ? 'titre' : 'toit')})` }),
    h('div', { class: 'recit-boite' },
      h('div', { class: 'recit-num' }, mode === 'histoire' ? 'Épilogue' : 'Fin de la survie'),
      h('h2', {}, mode === 'histoire' ? 'La ville se rallume' : extra),
      mode === 'histoire'
        ? h('p', {}, `Le masque du Baron se fend. La Marée se libère et, quartier après quartier, Néo-Wouri se rallume. Au marché, Ndem rouvre son étal ; au port, les grues se remettent à chanter. ${names} regardent l’aube monter sur la baie. La pluie, enfin, sent le matin.`)
        : h('p', {}, 'Les vagues du Syndicat ont fini par te submerger. Mais quelle résistance !'),
      h('div', { class: 'score-final' }, score.toLocaleString('fr-FR')),
      h('label', { class: 'opt' }, h('span', {}, 'Ton nom pour le tableau des records'), input),
      h('div', { class: 'actions' }, btn('Enregistrer', () => { api.sfx('valider'); done(input.value.trim().toUpperCase() || 'KEV'); }, 'b-main')),
      mode === 'histoire' ? h('p', { class: 'credits' }, 'KEVRAGE — conçu et développé avec Claude pour Kevin. Mode Survie débloqué !') : null,
    ),
  );
  return focusFirst(el);
};
