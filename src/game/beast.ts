/**
 * Das Tier als Zustandsautomat: ruhen, drohen, jagen, ausholen, zuschlagen, erholen, zurückkehren.
 * Es jagt mit den Augen (STORY.md): Ohne Sicht auf den Spieler verliert es ihn nach einer Weile.
 * Reine Logik, Sicht und Gelände kommen von außen.
 */
import { approach2d, turnTowards, type Vec3 } from './math';
import { angleTo } from './combat/reach';

export type BeastPhase = 'rest' | 'warn' | 'chase' | 'windup' | 'strike' | 'recover' | 'stunned' | 'return' | 'down';

export interface Flat {
  x: number;
  z: number;
}

export interface BeastConfig {
  hp: number;
  radius: number;
  walkSpeed: number;
  chaseSpeed: number;
  turnSpeed: number;
  sight: number;
  /** zusätzliche Reichweite, wenn der Spieler rennt: „Wer davonläuft, wird gesehen.“ */
  movingSight: number;
  /** halber Blickwinkel nach vorn, in Grad */
  sightCone: number;
  /** so nah bemerkt es den Spieler auch ohne Blick nach vorn */
  senseRange: number;
  loseTime: number;
  warnTime: number;
  returnRange: number;
  attackRange: number;
  windup: number;
  strike: number;
  recover: number;
  downTime: number;
  /** so lange taumelt es nach Parade, Stoß oder Wirbel, in s */
  stunTime: number;
  /** so lange danach bringt es nichts mehr aus dem Tritt, in s */
  stunGuard: number;
}

export interface BeastState {
  phase: BeastPhase;
  /** Zeit in der laufenden Phase, in s */
  time: number;
  x: number;
  z: number;
  facing: number;
  hp: number;
  home: Flat;
  /** Zeit ohne Sicht auf den Spieler */
  lost: number;
  /** Restzeit, in der es nicht taumeln kann, in s */
  steady: number;
}

export function createBeast(home: Flat, facing: number, config: BeastConfig): BeastState {
  return { phase: 'rest', time: 0, x: home.x, z: home.z, facing, hp: config.hp, home, lost: 0, steady: 0 };
}

/** So weit reicht der Biss von der Mitte des Tiers: dieselbe Entfernung, aus der es ausholt. */
export function biteReach(config: Pick<BeastConfig, 'attackRange' | 'radius'>): number {
  return config.attackRange + config.radius;
}

/** Blick nach vorn, bemerkt der Spieler nah genug, oder sieht es ihn über Hindernisse nicht? */
export function perceive(
  beast: BeastState,
  player: Vec3,
  playerSpeed: number,
  config: BeastConfig,
  clear: (from: Vec3, to: Vec3) => boolean,
): boolean {
  const feet: Vec3 = { x: beast.x, y: player.y, z: beast.z };
  const distance = Math.hypot(player.x - beast.x, player.z - beast.z);
  const sprinting = playerSpeed > config.sight / 4;
  const range = config.sight + (sprinting ? config.movingSight : 0);
  if (distance > range) return false;
  const ahead = angleTo(feet, beast.facing, player) <= (config.sightCone * Math.PI) / 180;
  if (!ahead && distance > config.senseRange) return false;
  return clear({ x: beast.x, y: player.y + 0.8, z: beast.z }, { x: player.x, y: player.y + 1.2, z: player.z });
}

/** Ein Schritt. `free` sagt, ob ein Stück Weg frei ist; sonst bleibt das Tier stehen. */
export function updateBeast(
  state: BeastState,
  sees: boolean,
  player: Flat,
  config: BeastConfig,
  dt: number,
  free: (from: Flat, to: Flat) => boolean,
): { state: BeastState; struck: boolean } {
  const distance = Math.hypot(player.x - state.x, player.z - state.z) - config.radius;
  const time = state.time + dt;
  const lost = sees ? 0 : state.lost + dt;
  const base = { ...state, time, lost, steady: Math.max(state.steady - dt, 0) };
  const toPlayer = { x: player.x, z: player.z };
  const turn = (target: Flat) => {
    const heading = Math.atan2(-(target.x - state.x), -(target.z - state.z));
    return turnTowards(state.facing, heading, config.turnSpeed * dt);
  };
  const walk = (target: Flat, speed: number) => {
    const next = approach2d(state, target, speed * dt);
    return free(state, next) ? next : { x: state.x, z: state.z };
  };
  const moved = (next: Flat, facing: number, phase: BeastPhase, extra: Partial<BeastState> = {}) => ({
    ...base,
    ...extra,
    x: next.x,
    z: next.z,
    facing,
    phase,
  });
  const reset = (phase: BeastPhase, extra: Partial<BeastState> = {}): BeastState => ({
    ...base,
    phase,
    time: 0,
    ...extra,
  });

  switch (state.phase) {
    case 'down':
      if (time < config.downTime) return { state: base, struck: false };
      return { state: reset('rest', { hp: config.hp, x: state.home.x, z: state.home.z, lost: 0 }), struck: false };

    case 'rest':
      if (sees) return { state: reset('warn'), struck: false };
      return { state: moved({ x: state.x, z: state.z }, state.facing, 'rest'), struck: false };

    case 'warn':
      if (!sees) return { state: reset('rest'), struck: false };
      if (time >= config.warnTime) return { state: reset('chase'), struck: false };
      return { state: moved({ x: state.x, z: state.z }, turn(toPlayer), 'warn'), struck: false };

    case 'chase':
      if (distance <= config.attackRange) {
        return { state: reset('windup'), struck: false };
      }
      if (lost > config.loseTime || Math.hypot(state.x - state.home.x, state.z - state.home.z) > config.returnRange) {
        return { state: reset('return', { lost: 0 }), struck: false };
      }
      return { state: moved(walk(toPlayer, config.chaseSpeed), turn(toPlayer), 'chase'), struck: false };

    case 'windup': {
      // Beim Ausholen dreht es sich noch zum Spieler. Das ist die Vorwarnung.
      const next = moved({ x: state.x, z: state.z }, turn(toPlayer), 'windup');
      if (time < config.windup) return { state: next, struck: false };
      return { state: reset('strike'), struck: true };
    }

    case 'strike':
      if (time < config.strike) return { state: base, struck: false };
      return { state: reset('recover'), struck: false };

    case 'recover':
      if (time < config.recover) return { state: base, struck: false };
      return { state: reset(sees ? 'chase' : 'return', { lost: 0 }), struck: false };

    case 'stunned':
      if (time < config.stunTime) return { state: base, struck: false };
      return { state: reset(sees ? 'chase' : 'return', { lost: 0 }), struck: false };

    case 'return': {
      if (sees && distance <= config.attackRange) return { state: reset('windup'), struck: false };
      if (sees) return { state: reset('chase'), struck: false };
      const home = state.home;
      if (Math.hypot(home.x - state.x, home.z - state.z) < 0.3) {
        return { state: reset('rest', { x: home.x, z: home.z }), struck: false };
      }
      return { state: moved(walk(home, config.walkSpeed), turn(home), 'return'), struck: false };
    }
  }
}

/** Tier und Figur stehen nicht ineinander: Kommt die Figur zu nah, weicht das Tier zurück, wenn dort Platz ist. */
export function keepGap(state: BeastState, player: Flat, gap: number, free: (from: Flat, to: Flat) => boolean): BeastState {
  if (state.phase === 'down') return state;
  const x = state.x - player.x;
  const z = state.z - player.z;
  const distance = Math.hypot(x, z);
  if (distance >= gap || distance < 1e-6) return state;
  const next = { x: player.x + (x / distance) * gap, z: player.z + (z / distance) * gap };
  return free(state, next) ? { ...state, ...next } : state;
}

/** Bringt das Tier aus dem Tritt und bricht seinen Angriff ab. Direkt danach steht es eine Weile fest. */
export function stunBeast(state: BeastState, config: BeastConfig): BeastState {
  if (state.phase === 'down' || state.steady > 0) return state;
  return { ...state, phase: 'stunned', time: 0, steady: config.stunTime + config.stunGuard };
}

/** Schaden am Tier. Bei null Lebenspunkten liegt es, danach steht es am Ursprung wieder auf. */
export function hurtBeast(state: BeastState, amount: number): { state: BeastState; killed: boolean } {
  if (state.phase === 'down') return { state, killed: false };
  const hp = Math.max(state.hp - amount, 0);
  if (hp > 0) return { state: { ...state, hp }, killed: false };
  return { state: { ...state, hp, phase: 'down', time: 0 }, killed: true };
}
