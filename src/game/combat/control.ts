/** Was der Kampfzustand der Bewegung erlaubt. */
import type { Vec3 } from '../math';
import type { MoveInput } from '../movement';
import { aimYaw } from './aim';
import type { FighterConfig, FighterState, Flat } from './fighter';

/** Ausweichrichtung in der Welt; ohne Richtungstaste geht es zurück. */
export function dodgeDirection(input: MoveInput): Flat {
  const length = Math.hypot(input.forward, input.right);
  const forward = length > 0 ? input.forward / length : -1;
  const right = length > 0 ? input.right / length : 0;
  const sin = Math.sin(input.cameraYaw);
  const cos = Math.cos(input.cameraYaw);
  return { x: -sin * forward + cos * right, z: -cos * forward - sin * right };
}

/** Ausweichen oder Rückstoß als feste Geschwindigkeit, sonst null. */
export function forcedMotion(state: FighterState, config: FighterConfig): Flat | null {
  if (state.dodge && state.dodge.time < config.dodge.time) {
    const { x, z } = state.dodge.direction;
    return { x: x * config.dodge.speed, z: z * config.dodge.speed };
  }
  if (state.stagger) {
    // Der Stoß läuft in der ersten Hälfte aus, danach steht die Figur.
    const fade = Math.max((state.stagger.left / state.stagger.total) * 2 - 1, 0);
    return { x: state.stagger.push.x * fade, z: state.stagger.push.z * fade };
  }
  return null;
}

/** Wohin sich die Figur dreht: Beim Ausholen und Blocken zum nahen Gegner, sonst undefined (Kamerarichtung). */
export function faceTarget(state: FighterState, input: MoveInput, config: FighterConfig & AimConfig, feet: Vec3, target: Vec3 | null, targetRadius: number): number | undefined {
  if (state.attack.phase === 'windup' && state.attack.kind) {
    const { reach, advance, active, halfAngle } = config[state.attack.kind];
    // Ein Rundumschlag braucht keine Richtung.
    if (halfAngle >= 180) return undefined;
    return aimYaw(feet, input.cameraYaw, target, reach + advance * active + targetRadius, config.aimCone);
  }
  // Beim Blocken zählt jeder Winkel, sonst schützt der Block nicht, wenn die Kamera woanders hinschaut.
  if (state.blocking && config.aimCone > 0) return aimYaw(feet, input.cameraYaw, target, config.blockAimRange, 180);
  return undefined;
}

export interface AimConfig {
  aimCone: number;
  blockAimRange: number;
}

/** Schritt nach vorn im Trefferfenster. Vor dem Gegner endet er, sonst schöbe die Figur ihn vor sich her. */
export function advanceMotion(state: FighterState, config: FighterConfig, facing: number, feet: Vec3, target: Vec3 | null, gap: number): Flat | null {
  const { kind, phase } = state.attack;
  if (phase !== 'active' || !kind || config[kind].advance <= 0) return null;
  const speed = target && Math.hypot(target.x - feet.x, target.z - feet.z) <= gap ? 0 : config[kind].advance;
  return { x: -Math.sin(facing) * speed, z: -Math.cos(facing) * speed };
}

export function restrictMove(state: FighterState, input: MoveInput, config: FighterConfig, advance: Flat | null = null): MoveInput {
  const still = { ...input, forward: 0, right: 0, jump: false, stance: false };
  if (state.fallen !== null) return still;
  if (state.dodge || state.stagger) return { ...still, push: forcedMotion(state, config) };
  // Beim Ausholen dreht sich die Figur noch zum Ziel, danach liegt die Richtung fest.
  if (state.attack.phase !== 'idle') return { ...still, stance: state.attack.phase === 'windup', push: advance };
  if (!state.drawn) return { ...input, stance: false };
  // Mit gezogener Waffe ist die Sprungtaste das Ausweichen.
  const ready = { ...input, jump: false, stance: true };
  return state.blocking ? { ...ready, sprint: false, walk: true } : ready;
}
