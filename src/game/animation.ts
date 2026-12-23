/** Welche Animation passt zum Bewegungszustand? Der Spielzustand bestimmt die Animation, nie umgekehrt. */
export const CLIPS = ['idle', 'walk', 'run', 'sprint', 'air', 'land'] as const;
export type Clip = (typeof CLIPS)[number];

export interface AnimationConfig {
  walkClipSpeed: number;
  runClipSpeed: number;
  sprintClipSpeed: number;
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
  weights: Record<Clip, number>;
}

export interface Motion {
  /** Geschwindigkeit in der Ebene, m/s */
  speed: number;
  verticalSpeed: number;
  onGround: boolean;
}

export function createAnimationState(): AnimationState {
  return { clip: 'idle', airTime: 0, landLeft: 0, weights: { idle: 1, walk: 0, run: 0, sprint: 0, air: 0, land: 0 } };
}

function groundClip(speed: number, speeds: LocomotionSpeeds): Clip {
  if (speed < 0.2) return 'idle';
  if (speed < (speeds.walkSpeed + speeds.runSpeed) / 2) return 'walk';
  if (speed < (speeds.runSpeed + speeds.sprintSpeed) / 2) return 'run';
  return 'sprint';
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
    if (motion.speed >= 0.2) landLeft = 0;
    clip = landLeft > 0 ? 'land' : groundClip(motion.speed, speeds);
  }

  const step = dt / config.fadeTime;
  const weights = { ...state.weights };
  for (const name of CLIPS) {
    const target = name === clip ? 1 : 0;
    const difference = target - weights[name];
    weights[name] += Math.sign(difference) * Math.min(Math.abs(difference), step);
  }
  return { clip, airTime, landLeft, weights };
}

/** Abspieltempo, damit die Füße zur Laufgeschwindigkeit passen. */
export function playbackRatio(clip: Clip, speed: number, config: AnimationConfig): number {
  const reference =
    clip === 'walk' ? config.walkClipSpeed : clip === 'run' ? config.runClipSpeed : clip === 'sprint' ? config.sprintClipSpeed : 0;
  if (reference === 0) return 1;
  return Math.min(Math.max(speed / reference, 0.6), 1.5);
}
