/**
 * Mots de fin de niveau (module pur, sans DOM) : un titre de victoire qui change d'une fois à
 * l'autre, une phrase qui nomme la performance, la prochaine récompense, et, en cas de K.O.,
 * une phrase courte qui dit pourquoi.
 */
import { GRADE_STEPS, gradeParts, parSeconds, type StageStats } from '../sim/game';
import { STAGES, type StageDef } from '../sim/stages';

export type Rank = 'S' | 'A' | 'B' | 'C';

/** Titres de victoire : ils tournent d'un niveau et d'une partie à l'autre. */
export const WIN_TITLES = [
  'Quartier libéré',
  'Rideau !',
  'La rue est à toi',
  'K.O. magistral',
  'Néo-Wouri respire',
  'Poings de mousson',
  'Personne ne tient',
  'Ça cogne dur',
] as const;

export const victoryTitle = (stageId: number, score: number): string =>
  WIN_TITLES[Math.abs(stageId * 3 + Math.floor(score / 1000)) % WIN_TITLES.length];

/** m:ss à partir d'un nombre de secondes. */
export const clock = (sec: number): string => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const pl = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`;

/** Une phrase qui nomme ce que le joueur vient de réussir. */
export function performanceLine(stats: StageStats, stage: StageDef, rank: Rank): string {
  const p = gradeParts(stats, stage);
  const time = clock(stats.time / 60);
  const dmg = Math.round(stats.damageTaken);
  if (rank === 'S') return `Rang S : ${time}, ${stats.maxCombo} coups d’affilée et ${dmg} points de vie perdus. Parfait.`;
  if (p.combo === 2) return `Enchaînement de ${stats.maxCombo} coups : ${stage.name} n’avait jamais vu ça.`;
  if (p.damage === 2) {
    if (dmg === 0) return 'Intouchable : pas un seul point de vie perdu.';
    return `Presque intouchable : ${dmg} ${dmg > 1 ? 'points de vie perdus' : 'point de vie perdu'}, pas plus.`;
  }
  if (p.time === 2) return `Bouclé en ${time}, sous le temps de référence.`;
  return `${pl(stats.kos, 'adversaire', 'adversaires')} au tapis en ${time}.`;
}

/** Le conseil le plus simple pour gagner un rang (null au rang S). */
export function rankTip(stats: StageStats, stage: StageDef, rank: Rank): string | null {
  if (rank === 'S') return null;
  const p = gradeParts(stats, stage);
  const next = rank === 'A' ? 'S' : rank === 'B' ? 'A' : 'B';
  // Le critère le plus faible d'abord : c'est là qu'un point coûte le moins.
  if (p.combo <= p.damage && p.combo <= p.time) return `Pour le rang ${next}, enchaîne ${GRADE_STEPS.combo[p.combo]} coups sans lâcher.`;
  if (p.damage <= p.time) return `Pour le rang ${next}, perds moins de ${GRADE_STEPS.damage[p.damage]} points de vie.`;
  return `Pour le rang ${next}, termine en moins de ${clock(parSeconds(stage) * GRADE_STEPS.time[p.time])}.`;
}

/** Ce qui attend le joueur : affiché en dernier. */
export function nextReward(stage: StageDef, stats: StageStats, rank: Rank): string {
  const tip = rankTip(stats, stage, rank);
  const after = STAGES[stage.id];
  let unlock: string;
  if (!after) unlock = 'Le Baron est tombé : l’épilogue t’attend.';
  else if (after.id === 4) unlock = `Débloqués : le niveau 4, ${after.name}, et le mode Survie !`;
  else unlock = `Débloqué : le niveau ${after.id}, ${after.name}.`;
  return tip ? `${unlock} ${tip}` : unlock;
}

/** Ce que le K.O. a laissé : qui a gagné, et ce qu'il restait à faire. */
export interface DefeatView {
  stageName: string;
  bossName: string | null;
  bossHpRatio: number;
  enemiesLeft: number;
}

/** Échec : court, et il dit pourquoi. */
export function defeatLine(d: DefeatView): string {
  if (d.bossName) {
    const pct = Math.max(1, Math.round(d.bossHpRatio * 100));
    return `Plus de vies face à ${d.bossName}, à qui il restait ${pct} % de santé.`;
  }
  if (d.enemiesLeft > 0) return `Plus de vies dans ${d.stageName} : ${pl(d.enemiesLeft, 'adversaire encore debout', 'adversaires encore debout')}.`;
  return `Plus de vies dans ${d.stageName}.`;
}

/** Fin de survie : la vague atteinte, comparée au record. */
export function survivalLine(wave: number, bestBefore: number): string {
  if (bestBefore <= 0) return `Vague ${wave} : ton premier record. À battre !`;
  if (wave > bestBefore) return `Vague ${wave} : nouveau record (l’ancien : vague ${bestBefore}).`;
  if (wave === bestBefore) return `Vague ${wave} : tu égales ton record.`;
  return `Vague ${wave} : ton record reste la vague ${bestBefore}. Encore ${bestBefore - wave + 1} pour le battre.`;
}
