import { HEROES, HERO_IDS } from '../sim/heroes';
import { DIFF } from '../sim/game';
import { STAGES } from '../sim/stages';
import type { HeroId } from '../sim/types';
import type { SaveStore } from '../save/save';
import { drawFigure } from '../render/figure';
import { lookFor } from '../render/looks';
import { ATTACKS, GUARD } from '../render/poses';
import { h, fmtTime } from './dom';
import { PORTRAITS, portraitStyle } from './portraits';
import { VERBE, eclat, feuille, generique, logo, mention } from './affiche';

export interface Api {
  save: SaveStore;
  artUrl(key: string): string;
  sfx(name: string): void;
  show(el: HTMLElement): void;
  startStory(heroes: HeroId[], diff: 0 | 1 | 2, stage: number): void;
  continueRun(): void;
  quickStart(): void;
  startSurvival(heroes: HeroId[], diff: 0 | 1 | 2): void;
  applyOptions(): void;
  title(): void;
}

const btn = (label: string, onclick: () => void, cls = '', disabled = false): HTMLButtonElement =>
  h('button', { class: `b ${cls}`, onclick: () => onclick(), disabled }, label);

const back = (api: Api, to: () => void = () => api.title()): HTMLButtonElement => btn('Retour', () => { api.sfx('menu'); to(); }, 'b-ghost');

/** Petit portrait animé dessiné avec le même moteur que le jeu. */
export const heroCanvas = (id: HeroId, pal: number, size: number, pose = GUARD): HTMLCanvasElement => {
  const c = h('canvas', { width: size * 2, height: size * 2, class: 'hero-cv' });
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.scale(2, 2);
    ctx.translate(size / 2, size * 0.94);
    const k = size / 110;
    ctx.scale(k, k);
    drawFigure(ctx, pose, lookFor('hero', id, pal), { facing: 1, flash: false, rim: '#2de2e6', weapon: null, alpha: 1, aura: null, time: 0, swing: false });
  }
  return c;
};

/**
 * Accueil : une affiche de film imprimée. L'illustration, un bandeau oblique pour l'accroche, le titre
 * sur le papier, un seul gros bandeau d'action sous le pouce (centré à 75 % de la hauteur : « Cogner »
 * lance le niveau 1 tout de suite, « Continuer » reprend la partie) et, en bas, le générique : modes,
 * records et réglages en petites capitales serrées.
 */
export const titleScreen = (api: Api): HTMLElement => {
  const s = api.save.data;
  const run = s.run;
  const survieOk = Object.values(s.progress.cleared).some(Boolean) || s.progress.unlocked >= 4;
  const main = run
    ? btn(`Continuer — niveau ${run.stage}`, () => { api.sfx('valider'); api.continueRun(); }, 'b-main b-principal')
    : btn(VERBE, () => { api.sfx('valider'); api.quickStart(); }, 'b-main b-principal');
  main.dataset.testid = 'principal';
  // Le petit mot de liaison du générique est posé en CSS (data-pre) : le libellé du bouton reste le nom seul.
  const link = (pre: string, label: string, go: () => void, disabled = false, sound = 'menu'): HTMLButtonElement => {
    const b = btn(label, () => { api.sfx(sound); go(); }, 'b-lien', disabled);
    b.dataset.pre = pre;
    return b;
  };
  return h('section', { id: 'titre', class: 'ecran titre' },
    h('div', { class: 'titre-fond', style: `background-image:url(${api.artUrl('titre')})` }),
    h('div', { class: 'titre-trame', 'aria-hidden': 'true' }),
    h('div', { class: 'titre-papier', 'aria-hidden': 'true' }),
    mention('Néo-Wouri Films présente', 'titre-presente'),
    eclat('3 héros', '6 niveaux', 'en néonscope'),
    h('p', { class: 'accroche' }, 'Une nuit de mousson. Une ville volée. Trois poings pour la rallumer.'),
    h('div', { class: 'titre-haut' }, logo()),
    h('div', { class: 'titre-action' }, main),
    h('nav', { class: 'titre-bas', 'aria-label': 'Autres modes et réglages' },
      h('div', { class: 'titre-liens' },
        link('le film', 'Histoire', () => api.show(selectScreen(api, 'histoire')), false, 'valider'),
        link(survieOk ? 'la séance sans fin' : 'dès le niveau 4', 'Survie', () => api.show(selectScreen(api, 'survie')), !survieOk, 'valider'),
        link('le box-office', 'Records', () => api.show(recordsScreen(api))),
        link('la fiche technique', 'Commandes', () => api.show(controlsScreen(api))),
        link('la projection', 'Options', () => api.show(optionsScreen(api))),
      ),
      generique(),
    ),
  );
};

export const selectScreen = (api: Api, mode: 'histoire' | 'survie'): HTMLElement => {
  const s = api.save.data;
  let players = 1;
  const picks: HeroId[] = [s.options.hero, s.options.hero === 'lina' ? 'ayo' : 'lina'];
  let diff = s.options.difficulty;
  let stage = 1;
  const root = h('section', { class: 'ecran selection' });
  const render = (): void => {
    root.replaceChildren();
    const cards = h('div', { class: 'cartes' });
    for (const id of HERO_IDS) {
      const d = HEROES[id];
      const sel = picks.slice(0, players).map((p, i) => (p === id ? i : -1)).filter((i) => i >= 0);
      const ps = portraitStyle(PORTRAITS[id], 1.25);
      const stat = (label: string, v: number): HTMLElement =>
        h('div', { class: 'stat' }, h('span', {}, label), h('i', { style: `--v:${v / 5}` }));
      const card = h('button', {
        class: `carte ${sel.length ? 'choisie' : ''} ${sel.includes(1) ? 'j2' : ''}`,
        'data-hero': id,
        onclick: () => {
          api.sfx('menu');
          if (players === 2 && picks[0] !== id && sel.length === 0) picks[1] = id;
          else picks[0] = id;
          render();
        },
      },
      h('div', { class: 'carte-art', 'data-testid': 'portrait', style: `background-image:url(${api.artUrl('titre')});background-size:${ps.size};background-position:${ps.position}` },
        h('div', { class: 'carte-sprite' }, heroCanvas(id, sel.includes(1) && picks[0] === picks[1] ? 1 : 0, 150, sel.length ? ATTACKS[id === 'bassek' ? 'uppercut' : id === 'lina' ? 'estoc' : 'circulaire'].hit : GUARD)),
      ),
      h('div', { class: 'carte-nom' }, d.name.toUpperCase()),
      h('div', { class: 'carte-titre' }, d.title),
      h('p', { class: 'carte-bio' }, d.bio),
      stat('Force', d.stats.force), stat('Vitesse', d.stats.vitesse), stat('Portée', d.stats.portee),
      sel.length ? h('div', { class: 'carte-badge' }, sel.map((i) => `${i + 1}P`).join(' ')) : null,
      );
      cards.append(card);
    }
    const seg = <T extends number>(label: string, opts: { v: T; t: string }[], cur: T, set: (v: T) => void): HTMLElement =>
      h('div', { class: 'seg' }, h('span', { class: 'seg-l' }, label),
        ...opts.map((o) => h('button', { class: `seg-b ${o.v === cur ? 'on' : ''}`, 'aria-pressed': o.v === cur ? 'true' : 'false', onclick: () => { api.sfx('menu'); set(o.v); render(); } }, o.t)));
    const unlocked = s.progress.unlocked;
    root.append(...(<(HTMLElement | null)[]>[
      mention(mode === 'histoire' ? 'Le casting' : 'Séance sans fin'),
      h('h2', {}, mode === 'histoire' ? 'Choisis ton combattant' : 'Survie : choisis ton combattant'),
      cards,
      h('div', { class: 'reglages' },
        seg('Joueurs', [{ v: 1, t: '1 joueur' }, { v: 2, t: '2 joueurs' }], players, (v) => { players = v; if (picks[1] === picks[0]) picks[1] = HERO_IDS.find((x) => x !== picks[0])!; }),
        seg('Difficulté', DIFF.map((d, i) => ({ v: i as 0 | 1 | 2, t: d.name })), diff, (v) => { diff = v; }),
        mode === 'histoire' && unlocked > 1
          ? seg('Départ', STAGES.filter((st) => st.id <= unlocked).map((st) => ({ v: st.id, t: `${st.id}` })), stage, (v) => { stage = v; })
          : null,
      ),
      players === 2 ? h('p', { class: 'aide' }, '2P : flèches + 1/2/3/0 du pavé numérique (ou , . / M), ou une seconde manette.') : null,
      h('div', { class: 'actions' },
        back(api),
        btn('Combattre', () => {
          api.sfx('valider');
          const heroes = picks.slice(0, players);
          s.options.difficulty = diff;
          if (mode === 'histoire') api.startStory(heroes, diff, stage);
          else api.startSurvival(heroes, diff);
        }, 'b-main'),
      ),
    ]).filter((x): x is HTMLElement => x !== null));
    (root.querySelector('.carte.choisie') as HTMLElement | null)?.focus();
  };
  render();
  return root;
};

export const storyScreen = (api: Api, stageId: number, onGo: () => void): HTMLElement => {
  const st = STAGES[stageId - 1];
  const go = btn('En route', () => { api.sfx('valider'); onGo(); }, 'b-main');
  const el = h('section', { class: 'ecran recit' },
    h('div', { class: 'recit-fond', style: `background-image:url(${api.artUrl(st.key)})` }),
    h('div', { class: 'recit-boite feuille' },
      h('div', { class: 'recit-num' }, `Niveau ${st.id} — ${st.place}`),
      h('h2', {}, st.name),
      h('p', {}, st.intro),
      go,
    ),
  );
  setTimeout(() => go.focus(), 50);
  return el;
};

export const recordsScreen = (api: Api): HTMLElement => {
  const s = api.save.data;
  const rows = s.scores.length
    ? s.scores.map((r, i) => h('tr', {}, h('td', {}, String(i + 1)), h('td', {}, r.name), h('td', {}, HEROES[r.hero].name), h('td', {}, r.mode), h('td', { class: 'num' }, r.score.toLocaleString('fr-FR'))))
    : [h('tr', {}, h('td', { colspan: 5 }, 'Aucun record pour l’instant. À toi de jouer !'))];
  const stages = STAGES.map((st) => {
    const r = s.progress.stages[st.id];
    return h('div', { class: `rang ${r ? 'r-' + r.grade : ''}` }, h('b', {}, r?.grade ?? '–'), h('span', {}, st.name), h('small', {}, r ? `${r.score.toLocaleString('fr-FR')} · ${fmtTime(r.time)}` : 'pas encore terminé'));
  });
  return h('section', { class: 'ecran records' }, feuille('',
    mention('Box-office'),
    h('h2', {}, 'Records'),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Nom'), h('th', {}, 'Héros'), h('th', {}, 'Mode'), h('th', {}, 'Score'))), h('tbody', {}, ...rows)),
    h('h3', {}, 'Meilleurs rangs'),
    h('div', { class: 'rangs' }, ...stages),
    h('p', { class: 'stats' },
      `${s.stats.kos} adversaires mis K.O. · meilleur enchaînement ${s.stats.maxCombo} · temps de jeu ${fmtTime(s.stats.playTime)} · survie : vague ${s.progress.survivalWave}`),
    h('div', { class: 'actions' }, back(api)),
  ));
};

export const controlsScreen = (api: Api, onBack?: () => void): HTMLElement =>
  h('section', { class: 'ecran commandes' }, feuille('',
    mention('Fiche technique'),
    h('h2', {}, 'Commandes'),
    h('div', { class: 'cols' },
      h('div', {}, h('h3', {}, 'Clavier'), h('ul', {},
        h('li', {}, h('b', {}, 'ZQSD / WASD / flèches'), ' se déplacer'),
        h('li', {}, h('b', {}, 'J ou X'), ' frapper (enchaîne jusqu’à 4 coups)'),
        h('li', {}, h('b', {}, 'K, C ou Espace'), ' sauter (frapper en l’air = coup sauté)'),
        h('li', {}, h('b', {}, 'L ou V'), ' spécial (+ direction : spécial d’assaut)'),
        h('li', {}, h('b', {}, 'I ou B'), ' déchaîner la RAGE quand la jauge est pleine'),
        h('li', {}, h('b', {}, 'Échap / P'), ' pause'),
      )),
      h('div', {}, h('h3', {}, 'Manette et tactile'), h('ul', {},
        h('li', {}, h('b', {}, 'X / A / B / Y'), ' frapper / sauter / spécial / rage'),
        h('li', {}, h('b', {}, 'Joystick à gauche'), ' se déplacer, poussé à fond pour courir'),
        h('li', {}, h('b', {}, 'Boutons à droite'), ' FRAPPE, SAUT, SPÉCIAL, RAGE'),
      )),
      h('div', {}, h('h3', {}, 'Astuces'), h('ul', {},
        h('li', {}, 'Double appui vers l’avant pour courir, puis frapper : attaque en course.'),
        h('li', {}, 'Marche contre un ennemi pour le saisir : frappe pour les coups de genou, direction opposée + frappe pour le projeter.'),
        h('li', {}, 'Un spécial coûte un tiers de jauge de rage ; sans jauge, il coûte un peu de vie.'),
        h('li', {}, 'Casse caisses et tonneaux : nourriture, armes et bonus.'),
      )),
    ),
    h('div', { class: 'actions' }, back(api, onBack)),
  ));

export const optionsScreen = (api: Api, onBack?: () => void): HTMLElement => {
  const o = api.save.data.options;
  const slider = (label: string, get: () => number, set: (v: number) => void): HTMLElement => {
    const inp = h('input', { type: 'range', min: 0, max: 100, value: Math.round(get() * 100), 'aria-label': label });
    inp.addEventListener('input', () => { set(Number(inp.value) / 100); api.applyOptions(); });
    return h('label', { class: 'opt' }, h('span', {}, label), inp);
  };
  const toggle = (label: string, get: () => boolean, set: (v: boolean) => void): HTMLElement => {
    const b = h('button', { class: `b b-small ${get() ? 'on' : ''}` }, get() ? 'Oui' : 'Non');
    b.addEventListener('click', () => { set(!get()); b.textContent = get() ? 'Oui' : 'Non'; b.classList.toggle('on', get()); api.applyOptions(); api.sfx('menu'); });
    return h('div', { class: 'opt' }, h('span', {}, label), b);
  };
  const touchBtn = h('button', { class: 'b b-small' }, o.touch === 'auto' ? 'Auto' : o.touch === 'on' ? 'Toujours' : 'Jamais');
  touchBtn.addEventListener('click', () => {
    o.touch = o.touch === 'auto' ? 'on' : o.touch === 'on' ? 'off' : 'auto';
    touchBtn.textContent = o.touch === 'auto' ? 'Auto' : o.touch === 'on' ? 'Toujours' : 'Jamais';
    api.applyOptions();
  });
  let confirmReset = false;
  const reset = btn('Effacer la sauvegarde', () => {
    if (!confirmReset) {
      confirmReset = true;
      reset.textContent = 'Sûr ? Appuie encore';
      return;
    }
    api.save.reset();
    api.save.save();
    api.title();
  }, 'b-danger');
  return h('section', { class: 'ecran options' }, feuille('',
    mention('Réglages de projection'),
    h('h2', {}, 'Options'),
    slider('Musique', () => o.music, (v) => { o.music = v; }),
    slider('Bruitages', () => o.sfx, (v) => { o.sfx = v; }),
    toggle('Vibrations', () => o.vibration, (v) => { o.vibration = v; }),
    toggle('Effets réduits (vieux téléphones)', () => o.lowFx, (v) => { o.lowFx = v; }),
    h('div', { class: 'opt' }, h('span', {}, 'Commandes tactiles'), touchBtn),
    h('div', { class: 'actions' }, back(api, onBack), reset),
  ));
};
