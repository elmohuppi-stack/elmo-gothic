import type { AttackKind } from './attack';

/** Kurzer Klick ist ein leichter Angriff, langes Halten ein schwerer. */
export interface PressState {
  /** Haltedauer in s, null ohne offenen Druck */
  held: number | null;
}

export const idlePress: PressState = { held: null };

/**
 * `pressed` ist im Schritt des Tastendrucks wahr, `down` solange die Taste unten ist. Der schwere
 * Schlag kommt schon beim Erreichen der Haltezeit, nicht erst beim Loslassen.
 */
export function updatePress(
  state: PressState,
  pressed: boolean,
  down: boolean,
  holdTime: number,
  dt: number,
): { state: PressState; request: AttackKind | null } {
  const held = pressed ? 0 : state.held;
  if (held === null) return { state: idlePress, request: null };
  if (!down) return { state: idlePress, request: 'light' };
  const next = held + dt;
  if (next >= holdTime - 1e-9) return { state: idlePress, request: 'heavy' };
  return { state: { held: next }, request: null };
}
