import { emptyIntent, type Intent } from '../sim/types';

/** État brut d'une manette virtuelle (clavier, manette ou tactile). */
export interface Pad {
  mx: number;
  my: number;
  attack: boolean;
  jump: boolean;
  special: boolean;
  rage: boolean;
  pause: boolean;
  run: boolean;
}

const emptyPad = (): Pad => ({ mx: 0, my: 0, attack: false, jump: false, special: false, rage: false, pause: false, run: false });

export type TouchKey = 'attack' | 'jump' | 'special' | 'rage';
type Action = 'up' | 'down' | 'left' | 'right' | 'attack' | 'jump' | 'special' | 'rage' | 'pause';

/** Touches (codes physiques, donc AZERTY et QWERTY marchent pareil). */
const P1: Record<string, Action> = {
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
  KeyJ: 'attack', KeyK: 'jump', KeyL: 'special', KeyI: 'rage', KeyU: 'rage',
  Space: 'jump', Escape: 'pause', KeyP: 'pause', Enter: 'pause',
};
const P1_SOLO: Record<string, Action> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyX: 'attack', KeyC: 'jump', KeyV: 'special', KeyB: 'rage',
};
const P2: Record<string, Action> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  Numpad1: 'attack', Numpad2: 'jump', Numpad3: 'special', Numpad0: 'rage',
  Comma: 'attack', Period: 'jump', Slash: 'special', Semicolon: 'attack', KeyM: 'rage',
};

export class Input {
  private keys = new Set<string>();
  /** Touches enfoncées depuis la dernière lecture (un appui très bref n'est jamais perdu). */
  private latch = new Set<string>();
  private prev: Pad[] = [emptyPad(), emptyPad()];
  /** Commandes tactiles (alimentées par l'interface). */
  touch: Pad = emptyPad();
  /** Boutons tactiles touchés depuis la dernière lecture : une tape plus brève qu'une image compte quand même. */
  private touchLatch = new Set<TouchKey>();
  players = 1;
  anyPressed = false;

  constructor(target: Window | null) {
    if (!target) return;
    target.addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      this.keys.add(e.code);
      this.latch.add(e.code);
      this.anyPressed = true;
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => this.keys.clear());
  }

  private fromKeys(map: Record<string, Action>, pad: Pad): void {
    for (const [code, act] of Object.entries(map)) {
      if (!this.keys.has(code) && !this.latch.has(code)) continue;
      if (act === 'up') pad.my = -1;
      else if (act === 'down') pad.my = 1;
      else if (act === 'left') pad.mx = -1;
      else if (act === 'right') pad.mx = 1;
      else pad[act] = true;
    }
  }

  private fromGamepad(index: number, pad: Pad): void {
    const gps = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gps[index];
    if (!gp) return;
    const ax = gp.axes[0] ?? 0;
    const ay = gp.axes[1] ?? 0;
    const b = (i: number): boolean => !!gp.buttons[i]?.pressed;
    if (ax < -0.4 || b(14)) pad.mx = -1;
    if (ax > 0.4 || b(15)) pad.mx = 1;
    if (ay < -0.4 || b(12)) pad.my = -1;
    if (ay > 0.4 || b(13)) pad.my = 1;
    if (b(2)) pad.attack = true;
    if (b(0)) pad.jump = true;
    if (b(1)) pad.special = true;
    if (b(3) || b(5)) pad.rage = true;
    if (b(9)) pad.pause = true;
    if (Math.abs(ax) > 0.92) pad.run = true;
    if (gp.buttons.some((x) => x.pressed)) this.anyPressed = true;
  }

  /** Lit l'état brut d'un joueur. */
  pad(player: number): Pad {
    const p = emptyPad();
    if (player === 0) {
      this.fromKeys(P1, p);
      if (this.players === 1) this.fromKeys(P1_SOLO, p);
      const t = this.touch;
      if (t.mx) p.mx = t.mx;
      if (t.my) p.my = t.my;
      const l = this.touchLatch;
      p.attack ||= t.attack || l.has('attack');
      p.jump ||= t.jump || l.has('jump');
      p.special ||= t.special || l.has('special');
      p.rage ||= t.rage || l.has('rage');
      p.pause ||= t.pause;
      p.run ||= t.run;
    } else {
      this.fromKeys(P2, p);
    }
    this.fromGamepad(player, p);
    return p;
  }

  /** Intention pour la simulation : les boutons ne comptent qu'à l'appui (front montant). */
  intent(player: number): Intent & { pause: boolean } {
    const p = this.pad(player);
    const q = this.prev[player];
    const it = { ...emptyIntent(), pause: false };
    it.mx = p.mx;
    it.my = p.my;
    it.attack = p.attack && !q.attack;
    it.jump = p.jump && !q.jump;
    it.special = p.special && !q.special;
    it.rage = p.rage && !q.rage;
    it.pause = p.pause && !q.pause;
    it.run = p.run;
    this.prev[player] = p;
    if (player >= this.players - 1) this.latch.clear();
    if (player === 0) this.touchLatch.clear();
    return it;
  }

  /** Navigation des menus : renvoie les directions/validations à l'appui. */
  menu(): { dx: number; dy: number; ok: boolean; back: boolean } {
    const p = this.pad(0);
    const q = this.prev[0];
    const r = {
      dx: p.mx !== q.mx ? p.mx : 0,
      dy: p.my !== q.my ? p.my : 0,
      ok: (p.attack && !q.attack) || (p.jump && !q.jump && !this.keys.has('Space')) || (this.keys.has('Enter') && !q.pause),
      back: p.special && !q.special,
    };
    this.prev[0] = { ...p, pause: this.keys.has('Enter') };
    this.latch.clear();
    return r;
  }

  /** Appui sur un bouton tactile (retenu jusqu'à la prochaine lecture). */
  press(key: TouchKey): void {
    this.touch[key] = true;
    this.touchLatch.add(key);
  }

  clear(): void {
    this.keys.clear();
    this.latch.clear();
    this.touchLatch.clear();
    this.touch = emptyPad();
  }
}
