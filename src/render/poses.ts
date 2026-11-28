import { lerp } from '../core/math';
import type { Actor } from '../sim/types';

/**
 * Pose squelettique. Angles en radians : 0 = membre vers le bas,
 * positif = vers l'avant (sens du regard). Le coude et le genou plient.
 */
export interface Pose {
  lean: number;
  hx: number;
  hy: number;
  head: number;
  sF: number;
  eF: number;
  sB: number;
  eB: number;
  hF: number;
  kF: number;
  hB: number;
  kB: number;
  /** Rotation du corps entier autour du bassin (chutes, plongeons). */
  rot: number;
}

const P = (o: Partial<Pose>): Pose => ({
  lean: 0.06, hx: 0, hy: 0, head: 0, sF: 0.55, eF: 1.9, sB: 0.25, eB: 2.1, hF: 0.22, kF: 0.18, hB: -0.22, kB: 0.18, rot: 0, ...o,
});

export const GUARD = P({});

interface AttackPose {
  wind: Pose;
  hit: Pose;
  /** Le personnage tourne sur lui-même pendant le coup. */
  spin?: boolean;
}

const A = (wind: Partial<Pose>, hit: Partial<Pose>, spin = false): AttackPose => ({ wind: P(wind), hit: P(hit), spin });

export const ATTACKS: Record<string, AttackPose> = {
  jab: A({ sF: 0.9, eF: 1.5, lean: 0.1 }, { sF: 1.55, eF: 0.05, lean: 0.16, hx: 2 }),
  direct: A({ sB: 0.4, eB: 1.8, lean: 0.0 }, { sB: 1.55, eB: 0.05, sF: 0.4, eF: 2.0, lean: 0.28, hx: 4 }),
  crochet: A({ sF: 0.2, eF: 1.6, lean: -0.1 }, { sF: 1.35, eF: 0.95, lean: 0.24, hx: 3 }),
  uppercut: A({ sF: 0.3, eF: 1.4, hy: 5, lean: 0.2 }, { sF: 2.5, eF: 0.55, hy: -4, lean: -0.08, hF: 0.1, kF: 0.05 }),
  balayette: A({ hF: 0.7, kF: 1.2, lean: -0.1 }, { hF: 1.35, kF: 0.0, hB: -0.15, kB: 0.6, hy: 5, lean: -0.25, sF: 0.9, eF: 1.4 }),
  circulaire: A({ hF: 0.9, kF: 1.6, lean: -0.2 }, { hF: 1.7, kF: 0.08, hB: -0.1, kB: 0.2, lean: -0.45, sF: -0.6, eF: 0.6, sB: 1.2, eB: 0.4 }),
  sautPied: A({ hF: 0.6, kF: 1.4, hB: -0.3, kB: 1.6 }, { hF: 1.25, kF: 0.0, hB: -0.25, kB: 1.7, lean: -0.3, sF: -0.4, eF: 0.8 }),
  glissade: A({ hy: 8, lean: 0.3 }, { hy: 18, lean: -0.75, hF: 1.5, kF: 0.0, hB: 0.7, kB: 1.9, sF: -0.6, eF: 0.4, sB: -0.9, eB: 0.3 }),
  genou: A({ hF: 0.5, kF: 1.0, sF: 1.1, eF: 0.6, sB: 1.0, eB: 0.7 }, { hF: 1.3, kF: 2.0, sF: 1.1, eF: 0.7, sB: 1.0, eB: 0.8, lean: 0.12 }),
  projection: A({ sF: 1.3, eF: 0.4, sB: 1.2, eB: 0.5, lean: 0.2 }, { sF: 2.6, eF: 0.2, sB: 2.5, eB: 0.2, lean: -0.35, hx: -3 }),
  tourbillon: A({ hy: 4, hF: 0.6, kF: 1.2 }, { hF: 1.6, kF: 0.1, hB: -0.1, kB: 0.3, lean: -0.4, sF: -1.0, eF: 0.3, sB: 1.4, eB: 0.3 }, true),
  genouVolant: A({ hy: 4, lean: 0.2 }, { hF: 1.55, kF: 2.1, hB: -0.45, kB: 0.6, sF: 2.7, eF: 0.3, sB: -0.5, eB: 0.6, lean: -0.08 }),
  plongeon: A({ sF: 2.4, sB: 2.4, eF: 0.3, eB: 0.3 }, { rot: 0.95, sF: 1.6, eF: 0.1, sB: 1.5, eB: 0.1, hF: 0.1, kF: 0.4, hB: -0.1, kB: 0.4 }),
  epaule: A({ lean: 0.2, hy: 3 }, { lean: 0.55, sF: 0.25, eF: 1.7, sB: -0.4, eB: 1.2, hF: 0.75, kF: 0.6, hB: -0.7, kB: 0.2, hx: 3 }),
  seisme: A({ hF: 1.4, kF: 1.6, sF: 2.9, eF: 0.3, sB: 2.8, eB: 0.3, lean: -0.15, hy: -6 }, { hy: 8, sF: 0.75, eF: 0.0, sB: 0.6, eB: 0.0, lean: 0.65, hF: 0.6, kF: 0.9, hB: -0.6, kB: 0.6 }),
  estoc: A({ sF: 0.7, eF: 1.2, sB: 0.5, eB: 1.4, lean: -0.05 }, { sF: 1.5, eF: 0.08, sB: 1.25, eB: 0.4, lean: 0.28, hx: 3 }),
  revers: A({ sF: 2.4, eF: 0.4, sB: 1.6, eB: 0.6, lean: -0.1 }, { sF: 0.9, eF: 0.5, sB: 2.3, eB: 0.3, lean: 0.12 }),
  fauche: A({ hy: 6, sF: 0.4, eF: 0.6 }, { hy: 12, sF: 1.05, eF: 0.1, sB: 0.85, eB: 0.3, lean: 0.45, hF: 0.7, kF: 1.1, hB: -0.7, kB: 0.4 }),
  abattu: A({ sF: 3.0, eF: 0.3, sB: 2.8, eB: 0.4, lean: -0.2 }, { sF: 1.2, eF: 0.1, sB: 1.0, eB: 0.2, lean: 0.38, hx: 3 }),
  sautBaton: A({ sF: 3.0, eF: 0.3, sB: 2.8, eB: 0.4, hF: 0.6, kF: 1.6, hB: -0.2, kB: 1.4 }, { sF: 1.1, eF: 0.1, sB: 0.9, eB: 0.2, lean: 0.35, hF: 0.7, kF: 1.5, hB: -0.3, kB: 1.4 }),
  moulinet: A({ sF: 1.4, eF: 0.4, sB: 1.2, eB: 0.5 }, { sF: 1.5, eF: 0.3, sB: 1.3, eB: 0.4, lean: 0.05 }, true),
  fleche: A({ lean: -0.1, sF: 0.8, eF: 1.0 }, { lean: 0.45, hF: 0.9, kF: 0.6, hB: -0.85, kB: 0.0, sF: 1.55, eF: 0.05, sB: 1.3, eB: 0.3, hy: 6, hx: 6 }),
  rage: A({ hy: 8, sF: -0.9, eF: 0.4, sB: -0.9, eB: 0.4, lean: 0.3, hF: 0.6, kF: 0.9, hB: -0.6, kB: 0.9 }, { sF: 1.6, eF: 0.05, sB: 1.6, eB: 0.05, hF: 1.5, kF: 0.1, lean: -0.3 }, true),
  arme: A({ sF: 3.2, eF: 0.4, sB: 0.4, eB: 1.8, lean: -0.2 }, { sF: 1.35, eF: 0.08, sB: 0.3, eB: 1.9, lean: 0.35, hx: 3 }),
  lancer: A({ sF: -0.8, eF: 1.3, lean: -0.2 }, { sF: 1.8, eF: 0.15, lean: 0.25, hx: 2 }),
};

export const lerpPose = (a: Pose, b: Pose, t: number): Pose => ({
  lean: lerp(a.lean, b.lean, t), hx: lerp(a.hx, b.hx, t), hy: lerp(a.hy, b.hy, t), head: lerp(a.head, b.head, t),
  sF: lerp(a.sF, b.sF, t), eF: lerp(a.eF, b.eF, t), sB: lerp(a.sB, b.sB, t), eB: lerp(a.eB, b.eB, t),
  hF: lerp(a.hF, b.hF, t), kF: lerp(a.kF, b.kF, t), hB: lerp(a.hB, b.hB, t), kB: lerp(a.kB, b.kB, t), rot: lerp(a.rot, b.rot, t),
});

export interface PoseOut {
  pose: Pose;
  /** Inversion de l'orientation (rotation sur soi). */
  flip: boolean;
  /** Intensité de la traînée de mouvement (0..1). */
  trail: number;
}

const walkPose = (c: number, run: boolean): Pose => {
  const s = Math.sin(c);
  const amp = run ? 0.75 : 0.42;
  return P({
    lean: run ? 0.32 : 0.08,
    hy: Math.abs(Math.cos(c)) * (run ? -3 : -1.5),
    hF: s * amp, kF: 0.2 + Math.max(0, -s) * (run ? 1.3 : 0.6),
    hB: -s * amp, kB: 0.2 + Math.max(0, s) * (run ? 1.3 : 0.6),
    sF: run ? 0.2 - s * 0.9 : 0.55 - s * 0.15, eF: run ? 1.6 : 1.9,
    sB: run ? 0.2 + s * 0.9 : 0.25 + s * 0.15, eB: run ? 1.6 : 2.1,
  });
};

/** Pose courante d'un acteur, selon son état. */
export const poseFor = (a: Actor, time: number): PoseOut => {
  const out: PoseOut = { pose: GUARD, flip: false, trail: 0 };
  switch (a.state) {
    case 'idle': {
      const b = Math.sin((time + a.id * 13) * 0.09);
      out.pose = P({ hy: b * 1.1, sF: 0.55 + b * 0.04, sB: 0.25 - b * 0.04, kF: 0.2 + b * 0.04, kB: 0.2 + b * 0.04 });
      break;
    }
    case 'walk':
    case 'enter':
      out.pose = walkPose(a.walkCycle, false);
      break;
    case 'run':
      out.pose = walkPose(a.walkCycle, true);
      out.trail = 0.4;
      break;
    case 'jump':
      out.pose = P({ hF: 0.8, kF: 1.5, hB: -0.1, kB: 1.4, sF: 1.2, eF: 1.2, sB: -0.3, eB: 1.0, lean: 0.1 - a.vz * 0.02 });
      break;
    case 'hurt':
      out.pose = P({ lean: -0.4, head: -0.4, sF: -0.4, eF: 0.8, sB: -0.6, eB: 0.6, hF: 0.4, kF: 0.4, hB: -0.3, kB: 0.1, hx: -2 });
      break;
    case 'grabbed':
      out.pose = P({ lean: -0.25, head: -0.3, sF: 0.3, eF: 0.5, sB: 0.1, eB: 0.6, hF: 0.15, kF: 0.3, hB: -0.1, kB: 0.3, hy: 2 });
      break;
    case 'fall':
    case 'thrown': {
      const r = a.state === 'thrown' ? -(a.t * 0.25) : -Math.min(1.45, 0.4 + a.t * 0.07);
      out.pose = P({ rot: r, lean: -0.2, sF: 2.6, eF: 0.4, sB: 2.2, eB: 0.5, hF: 0.6, kF: 0.8, hB: 0.2, kB: 0.4 });
      break;
    }
    case 'down':
      out.pose = P({ rot: -1.57, hy: 12, lean: 0, sF: 2.9, eF: 0.1, sB: 2.6, eB: 0.3, hF: 0.15, kF: 0.1, hB: -0.1, kB: 0.25, head: 0.2 });
      break;
    case 'getup': {
      const t = Math.min(1, a.t / 18);
      out.pose = lerpPose(P({ rot: -1.2, hy: 14, hF: 1.4, kF: 2.2, hB: 1.0, kB: 2.0, sF: 1.0, eF: 0.5 }), GUARD, t);
      break;
    }
    case 'grab':
      out.pose = P({ sF: 1.25, eF: 0.5, sB: 1.15, eB: 0.6, lean: 0.12 });
      break;
    case 'dead':
      out.pose = P({ rot: -1.57, hy: 12 });
      break;
    case 'attack': {
      const m = a.move!;
      const ap = ATTACKS[m.pose] ?? ATTACKS.jab;
      const t = a.moveT;
      const activeEnd = m.startup + m.active;
      if (t < m.startup) {
        out.pose = lerpPose(GUARD, ap.wind, Math.min(1, t / Math.max(1, m.startup)));
      } else if (t < activeEnd) {
        out.pose = ap.hit;
        out.trail = 1;
        if (ap.spin) out.flip = Math.floor((t - m.startup) / 4) % 2 === 1;
      } else {
        const r = Math.min(1, (t - activeEnd) / Math.max(1, m.recovery));
        out.pose = lerpPose(ap.hit, GUARD, r * r);
        out.trail = Math.max(0, 1 - r * 3);
      }
      break;
    }
  }
  return out;
};
