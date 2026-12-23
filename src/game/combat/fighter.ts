/** Kampfzustand einer Figur: Waffe, Tastendruck und laufender Schlag. */
import { createAttackState, updateAttack, type AttackConfig, type AttackState } from './attack';
import { idlePress, updatePress, type PressState } from './press';

export interface FighterState {
  drawn: boolean;
  press: PressState;
  attack: AttackState;
}

export interface FighterInput {
  /** Waffe ziehen oder wegstecken, nur im Schritt des Tastendrucks wahr */
  toggle: boolean;
  attackPressed: boolean;
  attackDown: boolean;
  onGround: boolean;
}

export function createFighterState(): FighterState {
  return { drawn: false, press: idlePress, attack: createAttackState() };
}

export function updateFighter(
  state: FighterState,
  input: FighterInput,
  config: AttackConfig & { holdTime: number },
  dt: number,
): FighterState {
  const idle = state.attack.phase === 'idle';
  // Mitten im Schlag lässt sich die Waffe nicht wegstecken.
  const drawn = input.toggle && idle ? !state.drawn : state.drawn;
  if (!drawn) return { drawn, press: idlePress, attack: createAttackState() };
  const press = updatePress(state.press, input.attackPressed, input.attackDown, config.holdTime, dt);
  // In der Luft beginnt kein Schlag.
  const request = idle && !input.onGround ? null : press.request;
  return { drawn, press: press.state, attack: updateAttack(state.attack, request, config, dt) };
}
