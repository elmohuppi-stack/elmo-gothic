/** Körperhaltung des Tiers aus seinem Zustand: Ducken, Sprung, Biss, Lauf und Rückfedern. Reine Logik. */
import type { BeastConfig, BeastPhase, BeastState, Flat } from './beast';
import { follow } from './math';

export interface BeastPoseConfig {
  recoil: { tilt: number; offset: number; decay: number; frequency: number };
  beast: {
    leap: number;
    leapHeight: number;
    leapStart: number;
    pullBack: number;
    /** Abstand der Schnauze von der Mitte des Tiers in m */
    snout: number;
    walkStride: number;
    runStride: number;
  };
}

export interface BeastPose {
  /** Ducken, 0 bis 1 */
  crouch: number;
  /** Versatz nach vorn und Höhe in m */
  forward: number;
  lift: number;
  /** Neigung des Körpers und des Kopfs in rad, positiv = Nase hoch */
  pitch: number;
  head: number;
  /** Maul, 0 zu bis 1 offen */
  jaw: number;
  /** Laufzyklus (0 bis 1, läuft um) und wie stark die Beine schwingen */
  stride: number;
  gait: number;
  /** 0 = Trab, 1 = Galopp */
  gallop: number;
  /** Rute in rad, positiv = hoch */
  tail: number;
  /** Umfallen, 0 steht, 1 liegt auf der Seite */
  fall: number;
  /** Rückfedern nach einem Treffer: Stoß im Raum und Zeit seither */
  recoil: { push: Flat; strength: number; time: number } | null;
}

interface Targets {
  crouch: number;
  forward: number;
  lift: number;
  pitch: number;
  head: number;
  jaw: number;
  tail: number;
}

const CALM: Targets = { crouch: 0, forward: 0, lift: 0, pitch: 0, head: 0, jaw: 0, tail: -0.5 };

export function createBeastPose(): BeastPose {
  return { ...CALM, stride: 0, gait: 0, gallop: 0, fall: 0, recoil: null };
}

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
const ease = (t: number) => t * t * (3 - 2 * t);

/** Der Schaden fällt am Ende des Ausholens. Genau dann ist der Sprung am weitesten und das Maul schnappt zu. */
function targets(state: BeastState, rules: BeastConfig, look: BeastPoseConfig['beast'], distance: number): Targets {
  const leap = Math.min(Math.max(distance - look.snout, 0), look.leap);
  switch (state.phase) {
    case 'warn':
      // Kopf tief, Zähne zeigen, der Körper bebt.
      return { ...CALM, crouch: 0.45, head: -0.25 + 0.03 * Math.sin(state.time * 40), jaw: 0.35, tail: 0.3 };
    case 'windup': {
      const share = clamp01(state.time / rules.windup);
      const back = ease(clamp01(share / look.leapStart));
      const jump = clamp01((share - look.leapStart) / (1 - look.leapStart));
      const forward = -look.pullBack * back * (1 - jump) + leap * jump;
      return {
        crouch: back * (1 - jump),
        forward,
        lift: look.leapHeight * Math.sin(Math.PI * jump),
        pitch: -0.12 * back * (1 - jump) + 0.25 * Math.sin(Math.PI * jump),
        head: 0.3 * back * (1 - jump) + 0.15 * jump,
        jaw: 0.3 * back + 0.7 * Math.min(jump * 2, 1),
        tail: 0.6,
      };
    }
    case 'strike':
      // Das Maul ist zu, der Kopf reißt nach unten.
      return { ...CALM, crouch: 0.2, forward: leap, pitch: -0.12, head: -0.35, tail: 0.3 };
    case 'recover':
      // Hecheln mit tiefem Kopf: die Lücke für den Gegenschlag.
      return { ...CALM, crouch: 0.15, head: -0.35, jaw: 0.4 + 0.2 * Math.sin(state.time * 14), tail: -0.7 };
    case 'stunned':
      // Der Kopf pendelt benommen, die Beine knicken ein.
      return { ...CALM, crouch: 0.35, pitch: 0.08 * Math.sin(state.time * 9), head: 0.25 * Math.sin(state.time * 9), jaw: 0.5, tail: -0.9 };
    case 'chase':
      return { ...CALM, crouch: 0.1, head: -0.1, jaw: 0.25, tail: 0 };
    default:
      return { ...CALM, head: 0.03 * Math.sin(state.time * 1.5) };
  }
}

/** Beim Ausholen gibt der Zustand die Haltung genau vor, sonst gleitet sie zum Ziel. */
const RATES: Partial<Record<BeastPhase, number>> = { windup: 60, strike: 40, recover: 7, stunned: 14 };

export function updateBeastPose(
  pose: BeastPose,
  state: BeastState,
  /** Tempo über Grund in m/s */
  speed: number,
  /** Abstand zur Figur, Mitte zu Mitte, in m */
  distance: number,
  rules: BeastConfig,
  look: BeastPoseConfig,
  dt: number,
): BeastPose {
  const goal = targets(state, rules, look.beast, distance);
  const rate = RATES[state.phase] ?? 10;
  const near = (key: keyof Targets) => follow(pose[key], goal[key], rate, dt);
  const gallop = clamp01((speed - rules.walkSpeed) / Math.max(rules.chaseSpeed - rules.walkSpeed, 0.01));
  const length = look.beast.walkStride + (look.beast.runStride - look.beast.walkStride) * gallop;
  const down = state.phase === 'down';
  const recoil = pose.recoil && { ...pose.recoil, time: pose.recoil.time + dt };
  return {
    crouch: near('crouch'),
    forward: near('forward'),
    lift: near('lift'),
    pitch: near('pitch'),
    head: near('head'),
    jaw: near('jaw'),
    tail: near('tail'),
    stride: (pose.stride + (speed * dt) / length) % 1,
    gait: follow(pose.gait, clamp01(speed / rules.walkSpeed), 12, dt),
    gallop: follow(pose.gallop, gallop, 8, dt),
    fall: down ? Math.min(pose.fall + dt / 0.45, 1) : 0,
    recoil: recoil && Math.exp(-look.recoil.decay * recoil.time) > 0.02 ? recoil : null,
  };
}

/** Ein Treffer: `push` zeigt vom Schlagenden zum Tier (Länge 1). */
export function hitBeastPose(pose: BeastPose, push: Flat, strength: number): BeastPose {
  return { ...pose, recoil: { push, strength, time: 0 } };
}

/** Auslenkung im Raum: Faktor 1 beim Treffer, dann schwingend und abklingend. */
export function recoilOffset(pose: BeastPose, look: BeastPoseConfig['recoil']): { x: number; z: number; tilt: number } {
  if (!pose.recoil) return { x: 0, z: 0, tilt: 0 };
  const { push, strength, time } = pose.recoil;
  const swing = strength * Math.exp(-look.decay * time) * Math.cos(2 * Math.PI * look.frequency * time);
  return { x: push.x * look.offset * swing, z: push.z * look.offset * swing, tilt: ((look.tilt * Math.PI) / 180) * swing };
}
