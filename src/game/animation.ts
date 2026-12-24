import { follow } from './math';

/** Welche Animation passt zum Bewegungszustand? Der Spielzustand bestimmt die Animation, nie umgekehrt. */
export const CLIPS = ['idle', 'walk', 'run', 'sprint', 'air', 'land'] as const;
export type Clip = (typeof CLIPS)[number];

const LAYERS = ['idle', 'move', 'air', 'land'] as const;
type Layer = (typeof LAYERS)[number];

const MOVING = 0.2;
/** langsamster Schrittzyklus in Sekunden, damit Schleichen nicht einfriert */
const MAX_CYCLE = 2.2;

export interface AnimationConfig {
  /** Weg, den der Originalclip in einem Zyklus aus zwei Schritten zurücklegt, in m */
  walkClipStride: number;
  runClipStride: number;
  sprintClipStride: number;
  /** gewünschte Dauer eines Zyklus aus zwei Schritten, in s; kürzer = kleinere Schritte */
  walkCycle: number;
  runCycle: number;
  sprintCycle: number;
  /** gemischte Beine sind durchgestreckter und stünden so weit im Boden, in m */
  blendLift: number;
  paceSmoothing: number;
  fadeTime: number;
  fallDelay: number;
  minAirTimeForLanding: number;
  landTime: number;
}

export interface LocomotionSpeeds {
  walkSpeed: number;
  runSpeed: number;
  sprintSpeed: number;
}

export interface AnimationState {
  clip: Clip;
  airTime: number;
  landLeft: number;
  layers: Record<Layer, number>;
  /** geglättetes Tempo, aus dem die Gangart gemischt wird */
  pace: number;
  /** Dauer eines Schrittzyklus in Sekunden */
  cycle: number;
  /** Höhenausgleich der Figur, in m */
  lift: number;
  /** Beine laufen rückwärts */
  backwards: boolean;
  /** Drehung des Körpers in die Gehrichtung, in rad */
  twist: number;
  weights: Record<Clip, number>;
}

export interface Motion {
  /** Geschwindigkeit in der Ebene, m/s */
  speed: number;
  verticalSpeed: number;
  onGround: boolean;
  /** Bewegungsrichtung gegenüber dem Blick in rad, positiv = links; fehlt sie, geht es geradeaus */
  heading?: number;
}

/** Ab diesem Winkel laufen die Beine rückwärts. Reines Seitwärtsgehen (90°) zählt noch als vorwärts. */
const BACKWARDS = (100 * Math.PI) / 180;
/** So weit dreht sich der Körper höchstens in die Gehrichtung, weil es keine Seitwärtsclips gibt. */
const MAX_TWIST = Math.PI / 3;

/** Bewegungsrichtung gegenüber dem Blick in rad, positiv = links. */
export function headingOf(velocity: { x: number; z: number }, facing: number): number {
  return Math.atan2(-velocity.x, -velocity.z) - facing;
}

/** Zerlegt die Gehrichtung in Schritte vor oder zurück und eine Drehung des Körpers. */
export function strideOf(heading: number): { backwards: boolean; twist: number } {
  const angle = Math.atan2(Math.sin(heading), Math.cos(heading));
  const backwards = Math.abs(angle) > BACKWARDS;
  const twist = backwards ? angle - Math.sign(angle) * Math.PI : angle;
  return { backwards, twist: Math.min(Math.max(twist, -MAX_TWIST), MAX_TWIST) };
}

export function createAnimationState(): AnimationState {
  return {
    clip: 'idle',
    airTime: 0,
    landLeft: 0,
    layers: { idle: 1, move: 0, air: 0, land: 0 },
    pace: 0,
    cycle: 1,
    lift: 0,
    backwards: false,
    twist: 0,
    weights: { idle: 1, walk: 0, run: 0, sprint: 0, air: 0, land: 0 },
  };
}

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Mischt die Gangarten so, dass die Schrittlänge zum Tempo passt. Die Laufclips machen
 * sehr lange Schritte; mit einem Anteil des Gehclips werden sie kürzer statt langsamer.
 */
export function blendGait(speed: number, speeds: LocomotionSpeeds, config: AnimationConfig) {
  const running = clamp01((speed - speeds.walkSpeed) / (speeds.runSpeed - speeds.walkSpeed));
  const sprinting = clamp01((speed - speeds.runSpeed) / (speeds.sprintSpeed - speeds.runSpeed));
  let cycle = mix(mix(config.walkCycle, config.runCycle, running), config.sprintCycle, sprinting);
  // Kürzer als der Gehclip geht nicht, darunter wird er langsamer abgespielt.
  if (speed * cycle < config.walkClipStride) cycle = Math.min(config.walkClipStride / Math.max(speed, 0.01), MAX_CYCLE);
  const fastStride = mix(config.runClipStride, config.sprintClipStride, sprinting);
  const long = clamp01((speed * cycle - config.walkClipStride) / (fastStride - config.walkClipStride));
  return { cycle, walk: 1 - long, run: long * (1 - sprinting), sprint: long * sprinting };
}

function groundClip(speed: number, speeds: LocomotionSpeeds): Clip {
  if (speed < MOVING) return 'idle';
  if (speed < (speeds.walkSpeed + speeds.runSpeed) / 2) return 'walk';
  if (speed < (speeds.runSpeed + speeds.sprintSpeed) / 2) return 'run';
  return 'sprint';
}

function layerOf(clip: Clip): Layer {
  return clip === 'walk' || clip === 'run' || clip === 'sprint' ? 'move' : clip;
}

export function updateAnimation(
  state: AnimationState,
  motion: Motion,
  speeds: LocomotionSpeeds,
  config: AnimationConfig,
  dt: number,
): AnimationState {
  const airTime = motion.onGround ? 0 : state.airTime + dt;
  let landLeft = Math.max(state.landLeft - dt, 0);
  let clip: Clip;
  if (!motion.onGround) {
    landLeft = 0;
    // Kurzes Abheben (Kanten, Stufen) soll nicht zur Fallanimation führen.
    const rising = motion.verticalSpeed > 3;
    clip = rising || airTime > config.fallDelay || state.clip === 'air' ? 'air' : state.clip;
  } else {
    if (state.clip === 'air' && state.airTime >= config.minAirTimeForLanding) landLeft = config.landTime;
    // Wer weiterläuft, bricht die Landung ab.
    if (motion.speed >= MOVING) landLeft = 0;
    clip = landLeft > 0 ? 'land' : groundClip(motion.speed, speeds);
  }

  // Die aktive Ebene steigt, alle anderen teilen sich den Rest. Die Summe bleibt 1.
  const active = layerOf(clip);
  const raised = Math.min(state.layers[active] + dt / config.fadeTime, 1);
  const rest = state.layers[active] < 1 ? (1 - raised) / (1 - state.layers[active]) : 0;
  const layers = { ...state.layers };
  for (const layer of LAYERS) layers[layer] = layer === active ? raised : layers[layer] * rest;

  // Beim Anhalten bleibt die letzte Gangart stehen und wird ausgeblendet.
  let pace = state.pace;
  if (active === 'move') pace = state.layers.move === 0 ? motion.speed : follow(pace, motion.speed, config.paceSmoothing, dt);
  const gait = blendGait(pace, speeds, config);
  const stride = strideOf(active === 'move' ? (motion.heading ?? 0) : 0);

  return {
    clip,
    airTime,
    landLeft,
    layers,
    pace,
    cycle: gait.cycle,
    lift: layers.move * 4 * gait.walk * (1 - gait.walk) * config.blendLift,
    // Beim Ausblenden behalten die Beine ihre Richtung.
    backwards: active === 'move' ? stride.backwards : state.backwards,
    twist: follow(state.twist, stride.twist, config.paceSmoothing, dt),
    weights: {
      idle: layers.idle,
      walk: layers.move * gait.walk,
      run: layers.move * gait.run,
      sprint: layers.move * gait.sprint,
      air: layers.air,
      land: layers.land,
    },
  };
}
