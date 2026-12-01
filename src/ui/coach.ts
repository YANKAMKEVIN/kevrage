/**
 * Main fantôme du premier geste. Elle ne vole aucun toucher (pointer-events: none) : on joue « à travers ».
 * Au doigt, elle se pose sur le joystick puis sur FRAPPE, la cible s'éclaire et le reste des commandes
 * s'assombrit ; au clavier, seule la consigne s'affiche. Le DOM n'est touché que quand l'étape change.
 */
import { HAND_PATH, HAND_TIP, guideLabel, type GuideStep } from '../core/guide';
import { h } from './dom';

const SVG = 'http://www.w3.org/2000/svg';
const HAND = 72;

export class Coach {
  readonly root: HTMLElement;
  private hand: HTMLElement;
  private label: HTMLElement;
  private step: GuideStep = null;
  private touch = false;

  constructor(private touchRoot: HTMLElement) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('width', String(HAND));
    svg.setAttribute('height', String(HAND));
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', HAND_PATH);
    svg.append(path);
    this.hand = h('div', { class: 'guide-main', 'data-testid': 'main-guide' });
    this.hand.append(svg);
    this.label = h('div', { class: 'guide-consigne', 'data-testid': 'consigne' });
    this.root = h('div', { id: 'guide', 'aria-live': 'polite' }, this.hand, this.label);
    window.addEventListener('resize', () => this.place());
  }

  /** À chaque pas de simulation : ne fait rien tant que l'étape et le mode d'entrée sont les mêmes. */
  set(step: GuideStep, touch: boolean): void {
    if (step === this.step && touch === this.touch) return;
    this.step = step;
    this.touch = touch;
    this.root.classList.toggle('visible', step !== null);
    this.root.dataset.etape = step ?? '';
    this.label.textContent = guideLabel(step, touch);
    this.touchRoot.classList.toggle('guide-avancer', touch && step === 'avancer');
    this.touchRoot.classList.toggle('guide-frapper', touch && step === 'frapper');
    this.place();
  }

  /** Pose le bout du doigt au centre de la cible (joystick ou FRAPPE). */
  private place(): void {
    const show = this.touch && this.step !== null;
    this.hand.hidden = !show;
    if (!show) return;
    const target = this.touchRoot.querySelector<HTMLElement>(this.step === 'avancer' ? '.t-stick' : '.t-attack');
    if (!target) return;
    const r = target.getBoundingClientRect();
    const k = HAND / 64;
    this.hand.style.left = `${Math.round(r.left + r.width / 2 - HAND_TIP.x * k)}px`;
    this.hand.style.top = `${Math.round(r.top + r.height / 2 - HAND_TIP.y * k)}px`;
  }
}
