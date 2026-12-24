/** Welche Körperhaltung zeigt der Kampfzustand? Der Zustand bestimmt Clip und Zeitpunkt, nie umgekehrt. */
import { follow } from '../math';
import type { FighterConfig, FighterState } from './fighter';

export const ACTIONS = ['ready', 'light', 'backhand', 'heavy', 'thrust', 'spin', 'counter', 'block', 'dodge', 'hurt', 'broken', 'down'] as const;
export type Action = (typeof ACTIONS)[number];

/** Im Gehen führt nur der Schwertarm eine eigene Haltung, daher ein Clip mehr als Aktionen. */
export const COMBAT_CLIPS = [...ACTIONS, 'carry'] as const;
export type CombatClip = (typeof COMBAT_CLIPS)[number];

/** Körperteile, die getrennt gemischt werden */
export type BodyPart = 'legs' | 'torso' | 'swordArm';

interface Swing {
  hit: number;
  follow: number;
  end: number;
}

export interface CombatPoseConfig {
  fadeIn: number;
  fadeOut: number;
  /** Stellen im Clip in s: Beginn und Ende des Trefferfensters, Ende der Bewegung */
  light: Swing;
  backhand: Swing;
  heavy: Swing;
  thrust: Swing;
  spin: Swing;
  counter: Swing;
  /** Längen der Clips in s */
  readyClip: number;
  dodgeClip: number;
  hurtClip: number;
  brokenClip: number;
  downClip: number;
  /** Dauer des Sturzes in s, danach bleibt die Figur liegen */
  fallTime: number;
  /** Höhe des Ausweichsprungs in m und Neigung in Grad */
  dodgeLift: number;
  dodgeLean: number;
}

export interface CombatPose {
  /** Anteil je Aktion; was zu 1 fehlt, zeigt die normale Bewegung */
  weights: Record<Action, number>;
  /** Zeitpunkt im Clip in s */
  times: Record<Action, number>;
  /** Höhe über dem Boden in m */
  lift: number;
  /** Neigung in rad, gesehen von der Figur */
  lean: { forward: number; right: number };
  /** Drehung des ganzen Körpers beim Wirbelschlag in rad, positiv = links */
  turn: number;
}

const record = (value: number) => Object.fromEntries(ACTIONS.map((action) => [action, value])) as Record<Action, number>;

export function createCombatPose(): CombatPose {
  return { weights: record(0), times: record(0), lift: 0, lean: { forward: 0, right: 0 }, turn: 0 };
}

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
const between = (from: number, to: number, share: number) => from + (to - from) * clamp01(share);

/** Aktion und Zeitpunkt im Clip. Bei `ready` läuft die Zeit frei weiter. */
function current(state: FighterState, rules: FighterConfig, clips: CombatPoseConfig): { action: Action; time?: number } | null {
  const { fallen, stagger, dodge, attack } = state;
  if (fallen !== null) return { action: 'down', time: clips.downClip * clamp01(fallen / clips.fallTime) };
  if (stagger) {
    const action = stagger.total === rules.stagger.guardBroken ? 'broken' : 'hurt';
    return { action, time: clips[`${action}Clip`] * clamp01(1 - stagger.left / stagger.total) };
  }
  if (dodge) return { action: 'dodge', time: between(0, clips.dodgeClip, dodge.time / (rules.dodge.time + rules.dodge.recover)) };
  if (attack.kind && attack.phase !== 'idle') {
    const action = attack.backhand ? 'backhand' : attack.kind;
    const { hit, follow, end } = clips[action];
    const share = attack.time / rules[attack.kind][attack.phase];
    if (attack.phase === 'windup') return { action, time: between(0, hit, share) };
    if (attack.phase === 'active') return { action, time: between(hit, follow, share) };
    return { action, time: between(follow, end, share) };
  }
  if (state.blocking) return { action: 'block', time: state.jolt > 0 ? rules.blockJolt - state.jolt : 0 };
  return state.drawn ? { action: 'ready' } : null;
}

/** So weit dreht sich die Figur vor dem Wirbel zurück und danach noch aus, in rad. */
const SPIN_BACK = 0.6;
const SPIN_REST = 0.3;
const FULL = Math.PI * 2;

/** Der Wirbel ist eine volle Drehung im Trefferfenster. Bricht er ab, dreht sich die Figur auf kurzem Weg zurück. */
function turnOf(before: number, { attack }: FighterState, rules: FighterConfig, dt: number): number {
  if (attack.kind !== 'spin' || attack.phase === 'idle') return follow(Math.atan2(Math.sin(before), Math.cos(before)), 0, 18, dt);
  const share = attack.time / rules.spin[attack.phase];
  if (attack.phase === 'windup') return between(0, -SPIN_BACK, share);
  if (attack.phase === 'active') return between(-SPIN_BACK, FULL - SPIN_REST, share);
  return between(FULL - SPIN_REST, FULL, share * 2);
}

export function updateCombatPose(
  pose: CombatPose,
  state: FighterState,
  facing: number,
  rules: FighterConfig,
  clips: CombatPoseConfig,
  dt: number,
): CombatPose {
  const now = current(state, rules, clips);
  const times = { ...pose.times, ready: (pose.times.ready + dt) % clips.readyClip };
  if (now?.time !== undefined) times[now.action] = now.time;

  // Die laufende Aktion steigt, alles andere teilt sich den Rest. Ohne Aktion steigt die normale Bewegung.
  const calm = !now || now.action === 'ready';
  const free = 1 - ACTIONS.reduce((sum, action) => sum + pose.weights[action], 0);
  const before = now ? pose.weights[now.action] : free;
  const raised = Math.min(before + dt / (calm ? clips.fadeOut : clips.fadeIn), 1);
  const rest = before < 1 ? (1 - raised) / (1 - before) : 0;
  const weights = record(0);
  for (const action of ACTIONS) weights[action] = action === now?.action ? raised : pose.weights[action] * rest;

  let lift = 0;
  const lean = { forward: 0, right: 0 };
  if (state.dodge) {
    const arc = Math.sin(Math.PI * clamp01(state.dodge.time / rules.dodge.time));
    const tilt = ((clips.dodgeLean * Math.PI) / 180) * arc;
    const { x, z } = state.dodge.direction;
    lift = clips.dodgeLift * arc;
    lean.forward = -(x * Math.sin(facing) + z * Math.cos(facing)) * tilt;
    lean.right = (x * Math.cos(facing) - z * Math.sin(facing)) * tilt;
  }
  return { weights, times, lift, lean, turn: turnOf(pose.turn, state, rules, dt) };
}

/** Anteil eines Kampfclips an einem Körperteil. `moving` (0 bis 1) sagt, wie weit die Beine gehen. */
export function clipShare(pose: CombatPose, clip: CombatClip, part: BodyPart, moving: number): number {
  if (clip === 'carry') return part === 'swordArm' ? pose.weights.ready * moving : 0;
  if (clip === 'ready') return pose.weights.ready * (1 - moving);
  if (clip === 'block' && part === 'legs') return pose.weights.block * (1 - moving);
  return pose.weights[clip];
}

/** Anteil der normalen Bewegung an einem Körperteil. */
export function motionShare(pose: CombatPose, part: BodyPart, moving: number): number {
  return clamp01(1 - COMBAT_CLIPS.reduce((sum, clip) => sum + clipShare(pose, clip, part, moving), 0));
}
