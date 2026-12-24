/** Was der Kampfzustand der Bewegung erlaubt. */
import type { MoveInput } from '../movement';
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

export function restrictMove(state: FighterState, input: MoveInput, config: FighterConfig): MoveInput {
  const still = { ...input, forward: 0, right: 0, jump: false, stance: false };
  if (state.fallen !== null) return still;
  if (state.dodge || state.stagger) return { ...still, push: forcedMotion(state, config) };
  // Beim Ausholen dreht sich die Figur noch zum Ziel, danach liegt die Richtung fest.
  if (state.attack.phase !== 'idle') return { ...still, stance: state.attack.phase === 'windup' };
  if (!state.drawn) return { ...input, stance: false };
  // Mit gezogener Waffe ist die Sprungtaste das Ausweichen.
  const ready = { ...input, jump: false, stance: true };
  return state.blocking ? { ...ready, sprint: false, walk: true } : ready;
}
