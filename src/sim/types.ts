/** Types partagés de la simulation (aucune dépendance au DOM). */

export type Team = 'hero' | 'enemy';
export type HeroId = 'ayo' | 'bassek' | 'lina';
export type Knock = 'stagger' | 'down' | 'launch';

export type ActorState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'attack'
  | 'hurt'
  | 'fall'
  | 'down'
  | 'getup'
  | 'grab'
  | 'grabbed'
  | 'thrown'
  | 'dead'
  | 'enter';

/** Intention de contrôle : produite par la manette d'un joueur ou par une IA. */
export interface Intent {
  mx: number;
  my: number;
  attack: boolean;
  jump: boolean;
  special: boolean;
  rage: boolean;
  /** Pour les IA : identifiant de coup à lancer directement. */
  move?: string;
  run?: boolean;
}

export const emptyIntent = (): Intent => ({ mx: 0, my: 0, attack: false, jump: false, special: false, rage: false });

export interface ProjectileDef {
  kind: 'bouteille' | 'onde' | 'eclair' | 'pave' | 'couteau';
  speed: number;
  damage: number;
  knock: Knock;
  life: number;
  arc?: boolean;
}

export interface MoveDef {
  id: string;
  pose: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  /** Portée horizontale relative à l'orientation [début, fin]. */
  reach: [number, number];
  /** Hauteur de la zone de frappe [bas, haut]. */
  zr: [number, number];
  depth?: number;
  knock: Knock;
  kb: number;
  launch?: number;
  hitstop?: number;
  stun?: number;
  /** Vitesse d'élan pendant le démarrage et la phase active. */
  lunge?: number;
  /** Super-armure : le coup n'est pas interrompu. */
  armor?: boolean;
  /** Frappe plusieurs fois pendant la phase active (toutes les n images). */
  multi?: number;
  /** Frappe tout autour (coups circulaires). */
  around?: boolean;
  projectile?: ProjectileDef;
  /** Invulnérabilité pendant le démarrage et la phase active. */
  invuln?: boolean;
  sfx?: string;
  rageGain?: number;
  /** Coût en vie si aucune jauge de rage (spéciaux). */
  hpCost?: number;
  /** Saut pendant le coup (vitesse verticale initiale). */
  hop?: number;
}

export interface Actor {
  id: number;
  team: Team;
  kind: string;
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  state: ActorState;
  t: number;
  move: MoveDef | null;
  moveT: number;
  hitIds: number[];
  lastHitAt: number;
  chain: number;
  chainOk: boolean;
  stun: number;
  invuln: number;
  hitstop: number;
  flash: number;
  grabId: number;
  grabT: number;
  grabHits: number;
  weapon: WeaponKind | null;
  weaponUses: number;
  scale: number;
  speed: number;
  weight: number;
  /** Pour l'IA. */
  ai: AiMemory | null;
  boss: boolean;
  player: number;
  rage: number;
  combo: number;
  comboT: number;
  score: number;
  lives: number;
  pushT: number;
  armorHits: number;
  downs: number;
  phase: number;
  walkCycle: number;
  runDir: number;
  tapDir: number;
  tapT: number;
  prevMx: number;
  pal: number;
  pressT: number;
  respawn: number;
  tag: string;
}

export interface AiMemory {
  cooldown: number;
  think: number;
  tx: number;
  ty: number;
  mode: 'approach' | 'circle' | 'retreat' | 'wait';
  moveCd: Record<string, number>;
  aggro: number;
}

export type WeaponKind = 'barre' | 'pave' | 'batte';

export type PickupKind = 'beignets' | 'brochette' | 'poisson' | 'billets' | 'montre' | 'rage' | 'vie' | WeaponKind;

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  z: number;
  vz: number;
  t: number;
  uses?: number;
}

export interface Breakable {
  id: number;
  kind: 'caisse' | 'tonneau' | 'poubelle' | 'etal';
  x: number;
  y: number;
  hp: number;
  drop: PickupKind | null;
  shake: number;
}

export interface Projectile {
  id: number;
  def: ProjectileDef;
  team: Team;
  owner: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  t: number;
  dead: boolean;
}

export interface Hazard {
  id: number;
  kind: 'poutre' | 'foudre';
  x: number;
  y: number;
  t: number;
  warn: number;
  done: boolean;
}

export type GameEvent =
  | { type: 'hit'; x: number; y: number; z: number; power: number; team: Team; heavy: boolean }
  | { type: 'ko'; id: number; boss: boolean }
  | { type: 'sfx'; name: string }
  | { type: 'pickup'; kind: PickupKind; x: number; y: number }
  | { type: 'break'; x: number; y: number; kind: string }
  | { type: 'shake'; power: number }
  | { type: 'go' }
  | { type: 'boss'; name: string; title: string }
  | { type: 'rage'; player: number }
  | { type: 'stageClear' }
  | { type: 'gameOver' }
  | { type: 'say'; text: string; who: string };
