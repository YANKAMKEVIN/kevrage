import type { Input } from '../input/input';
import { h } from './dom';

/**
 * Commandes tactiles : joystick virtuel à gauche, quatre boutons à droite.
 * Multi-touch (on peut se déplacer et frapper en même temps).
 */
export class TouchControls {
  readonly root: HTMLElement;
  private stick: HTMLElement;
  private knob: HTMLElement;
  private stickId: number | null = null;
  private origin = { x: 0, y: 0 };
  private rageBtn: HTMLElement;
  onPause: () => void = () => undefined;

  constructor(private input: Input, private vibrate: () => boolean) {
    this.knob = h('div', { class: 't-knob' });
    this.stick = h('div', { class: 't-stick' }, this.knob);
    const zone = h('div', { class: 't-zone' }, this.stick);
    const btn = (cls: string, label: string, key: 'attack' | 'jump' | 'special' | 'rage'): HTMLElement => {
      const b = h('div', { class: `t-btn ${cls}`, 'data-k': key }, h('span', {}, label));
      const down = (e: PointerEvent): void => {
        e.preventDefault();
        b.setPointerCapture?.(e.pointerId);
        this.input.touch[key] = true;
        b.classList.add('on');
        if (this.vibrate()) navigator.vibrate?.(12);
      };
      const up = (e: PointerEvent): void => {
        e.preventDefault();
        this.input.touch[key] = false;
        b.classList.remove('on');
      };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('lostpointercapture', up);
      return b;
    };
    this.rageBtn = btn('t-rage', 'RAGE', 'rage');
    const pad = h('div', { class: 't-pad' }, btn('t-attack', 'FRAPPE', 'attack'), btn('t-jump', 'SAUT', 'jump'), btn('t-special', 'SPÉCIAL', 'special'), this.rageBtn);
    const pause = h('button', { class: 't-pause', 'aria-label': 'Pause', onclick: () => this.onPause() }, 'II');
    this.root = h('div', { id: 'tactile' }, zone, pad, pause);

    zone.addEventListener('pointerdown', (e) => {
      if (this.stickId !== null) return;
      e.preventDefault();
      this.stickId = e.pointerId;
      zone.setPointerCapture?.(e.pointerId);
      const r = zone.getBoundingClientRect();
      this.origin = { x: e.clientX, y: e.clientY };
      this.stick.style.left = `${e.clientX - r.left}px`;
      this.stick.style.top = `${e.clientY - r.top}px`;
      this.stick.classList.add('on');
      this.move(e);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickId) this.move(e);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== this.stickId) return;
      this.stickId = null;
      this.input.touch.mx = 0;
      this.input.touch.my = 0;
      this.input.touch.run = false;
      this.knob.style.transform = 'translate(-50%,-50%)';
      this.stick.classList.remove('on');
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  private move(e: PointerEvent): void {
    const dx = e.clientX - this.origin.x;
    const dy = e.clientY - this.origin.y;
    const max = 46;
    const d = Math.hypot(dx, dy);
    const k = d > max ? max / d : 1;
    this.knob.style.transform = `translate(calc(-50% + ${dx * k}px), calc(-50% + ${dy * k}px))`;
    const dead = 12;
    this.input.touch.mx = Math.abs(dx) > dead ? Math.sign(dx) : 0;
    this.input.touch.my = Math.abs(dy) > dead * 1.2 ? Math.sign(dy) : 0;
    this.input.touch.run = Math.abs(dx) > max * 1.25;
  }

  setRageReady(on: boolean): void {
    this.rageBtn.classList.toggle('pret', on);
  }

  show(on: boolean): void {
    this.root.classList.toggle('visible', on);
  }
}
