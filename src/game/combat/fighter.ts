/** Kampfzustand der Spielfigur: Waffe, Schlag, Ausdauer, Block, Ausweichen und Trefferreaktion. */
import type { Vec3 } from '../math';
import { createAttackState, updateAttack, type AttackConfig, type AttackKind, type AttackState } from './attack';
import { idlePress, updatePress, type PressState } from './press';
import { withinAngle } from './reach';
import { regenerate, spend, type Stamina, type StaminaConfig } from './stamina';

export interface Flat {
  x: number;
  z: number;
}

export interface FighterConfig extends AttackConfig {
  holdTime: number;
  playerHp: number;
  /** so lange nach einer Niederlage wird noch kein Neustart angenommen, in s */
  retryDelay: number;
  stamina: StaminaConfig;
  /** halber Winkel vor der Figur, in dem der Block schützt, in Grad */
  blockHalfAngle: number;
  /** so lange ruckt die Figur nach einem abgewehrten Treffer, in s */
  blockJolt: number;
  dodge: {
    /** Dauer der Bewegung in s */
    time: number;
    /** so lange ab Beginn trifft kein Schlag, in s */
    safe: number;
    /** Stehen danach in s */
    recover: number;
    speed: number;
  };
  stagger: {
    time: number;
    /** Dauer, wenn die Ausdauer beim Blocken nicht reicht */
    guardBroken: number;
    /** Anfangstempo des Rückstoßes in m/s */
    push: number;
  };
}

export interface FighterState {
  drawn: boolean;
  press: PressState;
  attack: AttackState;
  hp: number;
  /** Zeit seit der Niederlage in s, sonst null. Von selbst steht die Figur nicht wieder auf. */
  fallen: number | null;
  stamina: Stamina;
  blocking: boolean;
  /** Restzeit des Rucks nach einem abgewehrten Treffer, in s */
  jolt: number;
  dodge: { time: number; direction: Flat } | null;
  /** knapp zu früher Wunsch auszuweichen */
  dodgeWish: { left: number; direction: Flat } | null;
  stagger: { left: number; total: number; push: Flat } | null;
}

export interface FighterInput {
  /** Waffe ziehen oder wegstecken, nur im Schritt des Tastendrucks wahr */
  toggle: boolean;
  attackPressed: boolean;
  attackDown: boolean;
  blockDown: boolean;
  /** Richtung in der Welt (Länge 1), nur im Schritt des Tastendrucks gesetzt */
  dodge: Flat | null;
  onGround: boolean;
}

export type HitResult = 'ignored' | 'dodged' | 'blocked' | 'broken' | 'hurt' | 'down';

const EPSILON = 1e-9;

export function createFighterState(config: FighterConfig): FighterState {
  return {
    drawn: false,
    press: idlePress,
    attack: createAttackState(),
    hp: config.playerHp,
    fallen: null,
    stamina: { value: config.stamina.max, wait: 0 },
    blocking: false,
    jolt: 0,
    dodge: null,
    dodgeWish: null,
    stagger: null,
  };
}

/** Bricht alles Laufende ab, Waffe, Leben und Ausdauer bleiben. */
function interrupted(state: FighterState): FighterState {
  return { ...state, press: idlePress, attack: createAttackState(), blocking: false, jolt: 0, dodge: null, dodgeWish: null, stagger: null };
}

export function updateFighter(state: FighterState, input: FighterInput, config: FighterConfig, dt: number): FighterState {
  if (state.fallen !== null) return { ...interrupted(state), fallen: state.fallen + dt };
  const rested = () => regenerate(state.stamina, false, config.stamina, dt);

  let stagger = state.stagger && { ...state.stagger, left: state.stagger.left - dt };
  if (stagger && stagger.left <= EPSILON) stagger = null;

  const idle = state.attack.phase === 'idle' && !state.dodge && !stagger;
  // Mitten in einer Aktion lässt sich die Waffe nicht wegstecken.
  const drawn = input.toggle && idle ? !state.drawn : state.drawn;
  if (!drawn) return { ...interrupted(state), drawn, stagger, stamina: rested() };

  let stamina = state.stamina;
  let dodge = state.dodge && { ...state.dodge, time: state.dodge.time + dt };
  if (dodge && dodge.time >= config.dodge.time + config.dodge.recover - EPSILON) dodge = null;
  let dodgeWish = state.dodgeWish && { ...state.dodgeWish, left: state.dodgeWish.left - dt };
  if (dodgeWish && dodgeWish.left <= EPSILON) dodgeWish = null;
  if (input.dodge) dodgeWish = { left: config.bufferTime, direction: input.dodge };
  const free = state.attack.phase === 'idle' && !dodge && !stagger && input.onGround;
  if (dodgeWish && free && stamina.value >= config.stamina.dodge) {
    dodge = { time: 0, direction: dodgeWish.direction };
    dodgeWish = null;
    stamina = spend(stamina, config.stamina.dodge, config.stamina);
  }

  const press = updatePress(state.press, input.attackPressed, input.attackDown, config.holdTime, dt);
  // In der Luft beginnt kein Schlag.
  const request = state.attack.phase === 'idle' && !input.onGround ? null : press.request;
  const canStart = (kind: AttackKind) => !dodge && !stagger && stamina.value >= config.stamina[kind];
  const attack = updateAttack(state.attack, request, config, dt, canStart);
  if (attack.kind && attack.phase === 'windup' && state.attack.phase !== 'windup') {
    stamina = spend(stamina, config.stamina[attack.kind], config.stamina);
  }

  const blocking = input.blockDown && attack.phase === 'idle' && !dodge && !stagger && input.onGround;
  stamina = regenerate(stamina, blocking || attack.phase !== 'idle' || dodge !== null, config.stamina, dt);
  const jolt = blocking ? Math.max(state.jolt - dt, 0) : 0;
  return { ...state, drawn, press: press.state, attack, stamina, blocking, jolt, dodge, dodgeWish, stagger };
}

/** Der Sturz ist zu sehen gewesen, jetzt darf die Eingabe den Neustart auslösen. */
export function canRetry(state: FighterState, config: FighterConfig): boolean {
  return state.fallen !== null && state.fallen >= config.retryDelay;
}

/** Ein gegnerischer Schlag kommt an. `from` ist der Fußpunkt des Angreifers. */
export function receiveHit(
  state: FighterState,
  amount: number,
  from: Vec3,
  feet: Vec3,
  facing: number,
  config: FighterConfig,
): { state: FighterState; result: HitResult } {
  if (state.fallen !== null) return { state, result: 'ignored' };
  if (state.dodge && state.dodge.time < config.dodge.safe) return { state, result: 'dodged' };

  const guarded = state.blocking && withinAngle(feet, facing, from, config.blockHalfAngle);
  const cost = amount * config.stamina.blockPerDamage;
  if (guarded && state.stamina.value >= cost) {
    return { state: { ...state, stamina: spend(state.stamina, cost, config.stamina), jolt: config.blockJolt }, result: 'blocked' };
  }

  const hp = Math.max(state.hp - amount, 0);
  const stamina = guarded ? spend(state.stamina, cost, config.stamina) : state.stamina;
  const next = { ...interrupted(state), hp, stamina };
  if (hp === 0) return { state: { ...next, fallen: 0 }, result: 'down' };
  const x = feet.x - from.x;
  const z = feet.z - from.z;
  const scale = config.stagger.push / Math.max(Math.hypot(x, z), 0.01);
  const total = guarded ? config.stagger.guardBroken : config.stagger.time;
  return {
    state: { ...next, stagger: { left: total, total, push: { x: x * scale, z: z * scale } } },
    result: guarded ? 'broken' : 'hurt',
  };
}
