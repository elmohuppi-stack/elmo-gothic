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
  /** Selbstheilung: Lebenspunkte je Sekunde, sobald so lange kein Schaden kam (in s) */
  heal: { regen: number; delay: number };
  /** so lange nach einer Niederlage wird noch kein Neustart angenommen, in s */
  retryDelay: number;
  stamina: StaminaConfig;
  /** halber Winkel vor der Figur, in dem der Block schützt, in Grad */
  blockHalfAngle: number;
  /** so lange ruckt die Figur nach einem abgewehrten Treffer, in s */
  blockJolt: number;
  /** so kurz nach dem Hochnehmen der Waffe ist der Block eine Parade, in s */
  parryTime: number;
  /** so lange muss die Waffe vorher unten gewesen sein, sonst wäre Hämmern auf die Taste eine Dauerparade, in s */
  parryRest: number;
  /** so lange nach einem abgewehrten Treffer wird der nächste Schlag zum Konter, in s */
  counterTime: number;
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
  /** Restzeit in s, bis die Selbstheilung beginnt */
  healWait: number;
  /** Zeit seit der Niederlage in s, sonst null. Von selbst steht die Figur nicht wieder auf. */
  fallen: number | null;
  stamina: Stamina;
  blocking: boolean;
  /** Blocktaste im letzten Schritt */
  blockHeld: boolean;
  /** Dauer des laufenden Blocks in s */
  blockTime: number;
  /** Zeit seit dem letzten Block in s */
  unguarded: number;
  /** Restzeit für einen Konter in s */
  counter: number;
  /** Restzeit des Rucks nach einem abgewehrten Treffer, in s */
  jolt: number;
  dodge: { time: number; direction: Flat } | null;
  /** knapp zu früher Wunsch auszuweichen */
  dodgeWish: { left: number; direction: Flat } | null;
  stagger: { left: number; total: number; push: Flat } | null;
}

export type Special = 'thrust' | 'spin' | 'heavy';

export interface FighterInput {
  /** Waffe ziehen oder wegstecken, nur im Schritt des Tastendrucks wahr */
  toggle: boolean;
  attackPressed: boolean;
  /** Spezialattacke, nur im Schritt des Tastendrucks gesetzt */
  special: Special | null;
  attackDown: boolean;
  blockDown: boolean;
  /** Richtung in der Welt (Länge 1), nur im Schritt des Tastendrucks gesetzt */
  dodge: Flat | null;
  onGround: boolean;
}

export type HitResult = 'ignored' | 'dodged' | 'parried' | 'blocked' | 'broken' | 'hurt' | 'down';

const EPSILON = 1e-9;

export function createFighterState(config: FighterConfig): FighterState {
  return {
    drawn: false,
    press: idlePress,
    attack: createAttackState(),
    hp: config.playerHp,
    healWait: 0,
    fallen: null,
    stamina: { value: config.stamina.max, wait: 0 },
    blocking: false,
    blockHeld: false,
    blockTime: 0,
    unguarded: config.parryRest,
    counter: 0,
    jolt: 0,
    dodge: null,
    dodgeWish: null,
    stagger: null,
  };
}

/** Bricht alles Laufende ab, Waffe, Leben und Ausdauer bleiben. */
function interrupted(state: FighterState): FighterState {
  return { ...state, press: idlePress, attack: createAttackState(), blocking: false, blockTime: 0, counter: 0, jolt: 0, dodge: null, dodgeWish: null, stagger: null };
}

export function updateFighter(state: FighterState, input: FighterInput, config: FighterConfig, dt: number): FighterState {
  if (state.fallen !== null) return { ...interrupted(state), fallen: state.fallen + dt };
  const healed = regenerate({ value: state.hp, wait: state.healWait }, 1, { max: config.playerHp, regen: config.heal.regen }, dt);
  state = { ...state, hp: healed.value, healWait: healed.wait };
  const rested = () => regenerate(state.stamina, 1, config.stamina, dt);

  let stagger = state.stagger && { ...state.stagger, left: state.stagger.left - dt };
  if (stagger && stagger.left <= EPSILON) stagger = null;

  const idle = state.attack.phase === 'idle' && !state.dodge && !stagger;
  // Mitten in einer Aktion lässt sich die Waffe nicht wegstecken.
  // Schlagen und Blocken ziehen sie von selbst, im Ernstfall denkt niemand an die Taste R.
  const reflex = !state.drawn && idle && (input.attackPressed || input.special !== null || (input.blockDown && !state.blockHeld));
  const drawn = input.toggle && idle ? !state.drawn : state.drawn || reflex;
  if (!drawn) return { ...interrupted(state), drawn, stagger, stamina: rested(), blockHeld: input.blockDown, unguarded: state.unguarded + dt };

  let stamina = state.stamina;
  let dodge = state.dodge && { ...state.dodge, time: state.dodge.time + dt };
  if (dodge && dodge.time >= config.dodge.time + config.dodge.recover - EPSILON) dodge = null;
  let dodgeWish = state.dodgeWish && { ...state.dodgeWish, left: state.dodgeWish.left - dt };
  if (dodgeWish && dodgeWish.left <= EPSILON) dodgeWish = null;
  if (input.dodge) dodgeWish = { left: config.bufferTime, direction: input.dodge };

  // Verteidigung geht vor: Ein neuer Druck auf Block bricht das Ausholen ab, das Erholen endet mit jedem Block.
  const guarding = input.blockDown && !state.blockHeld;
  const breaks = (guarding && state.attack.phase === 'windup') || (input.blockDown && state.attack.phase === 'recover');
  const running = breaks ? createAttackState() : state.attack;
  const counterLeft = Math.max(state.counter - dt, 0);

  const free = (running.phase === 'idle' || running.phase === 'recover') && !dodge && !stagger && input.onGround;
  let evading = running;
  if (dodgeWish && free && stamina.value >= config.stamina.dodge) {
    evading = createAttackState();
    dodge = { time: 0, direction: dodgeWish.direction };
    dodgeWish = null;
    stamina = spend(stamina, config.stamina.dodge, config.stamina);
  }

  const press = updatePress(state.press, input.attackPressed, input.attackDown, config.holdTime, dt);
  // In der Luft beginnt kein Schlag.
  const wish = input.special ?? (press.request && counterLeft > 0 ? 'counter' : press.request);
  const request = running.phase === 'idle' && !input.onGround ? null : wish;
  const canStart = (kind: AttackKind) => !dodge && !stagger && stamina.value >= config.stamina[kind];
  const attack = updateAttack(evading, request, config, dt, canStart);
  if (attack.kind && attack.phase === 'windup' && evading.phase !== 'windup') {
    stamina = spend(stamina, config.stamina[attack.kind], config.stamina);
  }

  const blocking = input.blockDown && attack.phase === 'idle' && !dodge && !stagger && input.onGround;
  const rate = attack.phase !== 'idle' || dodge ? 0 : blocking ? config.stamina.blockRegen : 1;
  stamina = regenerate(stamina, rate, config.stamina, dt);
  // Zu schnell wieder hochgenommen: Der Block hält, zählt aber nicht mehr als Parade.
  const raised = state.blocking || state.unguarded >= config.parryRest ? state.blockTime : config.parryTime;
  const blockTime = blocking ? raised + dt : 0;
  const unguarded = blocking ? 0 : state.unguarded + dt;
  // Der Konter ist verbraucht, sobald ein Schlag beginnt.
  const counter = attack.phase === 'idle' ? counterLeft : 0;
  const jolt = blocking ? Math.max(state.jolt - dt, 0) : 0;
  return { ...state, drawn, press: press.state, attack, stamina, blocking, blockHeld: input.blockDown, blockTime, unguarded, counter, jolt, dodge, dodgeWish, stagger };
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
  const caught = { ...state, jolt: config.blockJolt, counter: config.counterTime };
  if (guarded && state.blockTime <= config.parryTime) return { state: caught, result: 'parried' };
  if (guarded && state.stamina.value >= cost) {
    return { state: { ...caught, stamina: spend(state.stamina, cost, config.stamina) }, result: 'blocked' };
  }

  // Reicht die Ausdauer nur für einen Teil, fängt der Block auch nur diesen Teil ab.
  const absorbed = guarded ? state.stamina.value / config.stamina.blockPerDamage : 0;
  const hp = Math.max(state.hp - Math.max(amount - absorbed, 0), 0);
  const stamina = guarded ? spend(state.stamina, cost, config.stamina) : state.stamina;
  const next = { ...interrupted(state), hp, stamina, healWait: config.heal.delay };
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
