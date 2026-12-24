/**
 * Zweikampf Figur gegen Taubwolf auf freiem Boden, aus denselben Regeln wie im Spiel und in derselben
 * Reihenfolge wie main.ts und combat.ts. Spielweisen sind kleine Programme mit menschlicher Reaktionszeit.
 */
import { beastData, combatConfig, playerConfig } from '../src/data';
import { biteReach, createBeast, hurtBeast, keepGap, perceive, stunBeast, updateBeast, type BeastPhase } from '../src/game/beast';
import { registerHit } from '../src/game/combat/attack';
import { advanceMotion, dodgeDirection, faceTarget, restrictMove } from '../src/game/combat/control';
import { createFighterState, receiveHit, updateFighter, type FighterState, type Special } from '../src/game/combat/fighter';
import { inReach } from '../src/game/combat/reach';
import { createMovementState, updateMovement, type Ground } from '../src/game/movement';

const DT = 1 / 60;
const GROUND: Ground = { state: 'ground', normal: { x: 0, y: 1, z: 0 }, step: false };

/** Was die Spielweise sieht: die Figur sofort, das Tier um die Reaktionszeit verspätet. */
export interface View {
  time: number;
  distance: number;
  fighter: FighterState;
  beast: BeastPhase;
  /** Zeit seit dem gesehenen Phasenbeginn in s, ohne die Reaktionszeit */
  beastSince: number;
  reaction: number;
}
/** Tasten eines Schritts. Die Kamera zeigt immer auf das Tier. */
export interface Keys {
  forward?: number;
  attack?: 'press' | 'hold';
  block?: boolean;
  dodge?: boolean;
  special?: Special;
}
export type Style = (view: View) => Keys;

export interface Setup {
  /** Startabstand in m */
  distance: number;
  /** Blickrichtung des Tiers beim Start in rad; 0 = zur Figur hin ist `Math.PI` */
  beastFacing: number;
  /** Reaktionszeit in s */
  reaction: number;
  /** So weit zeigt die Kamera am Tier vorbei, in rad */
  cameraOff?: number;
}

export interface Result {
  winner: 'player' | 'beast' | 'none';
  seconds: number;
  playerHp: number;
  beastHp: number;
}

export function duel(style: Style, setup: Setup, limit = 60): Result {
  let fighter = updateFighter(createFighterState(combatConfig), { ...quiet(), toggle: true }, combatConfig, DT);
  let movement = createMovementState(0);
  let beast = createBeast({ x: 0, z: -setup.distance }, setup.beastFacing, beastData);
  const feet = { x: 0, y: 0, z: 0 };
  const seen: { phase: BeastPhase; time: number }[] = [];
  const lag = Math.round(setup.reaction / DT);
  let attackWasDown = false;
  let specialWasDown = false;
  let step = 0;

  for (; step * DT < limit && fighter.fallen === null && beast.phase !== 'down'; step++) {
    seen.push({ phase: beast.phase, time: beast.time });
    const late = seen[Math.max(seen.length - 1 - lag, 0)]!;
    const distance = Math.hypot(beast.x - feet.x, beast.z - feet.z);
    const keys = style({ time: step * DT, distance, fighter, beast: late.phase, beastSince: late.time, reaction: setup.reaction });
    const cameraYaw = Math.atan2(feet.x - beast.x, feet.z - beast.z) + (setup.cameraOff ?? 0);

    const move = { forward: keys.forward ?? 0, right: 0, sprint: false, walk: false, jump: Boolean(keys.dodge), cameraYaw, stance: true };
    const dodge = move.jump ? dodgeDirection(move) : null;
    const enemy = { x: beast.x, y: 0, z: beast.z };
    const face = faceTarget(fighter, move, combatConfig, feet, enemy, beastData.hurtRadius);
    const advance = advanceMotion(fighter, combatConfig, movement.facing, feet, enemy, beastData.bodyGap + 0.2);
    movement = updateMovement(movement, { ...restrictMove(fighter, move, combatConfig, advance), face }, GROUND, playerConfig, DT);
    feet.x += movement.velocity.x * DT;
    feet.z += movement.velocity.z * DT;

    const attackDown = keys.attack !== undefined;
    fighter = updateFighter(
      fighter,
      { toggle: false, attackPressed: attackDown && !attackWasDown, attackDown, special: (!specialWasDown && keys.special) || null, blockDown: Boolean(keys.block), dodge, onGround: true },
      combatConfig,
      DT,
    );
    attackWasDown = attackDown;
    specialWasDown = keys.special !== undefined;

    const sees = fighter.fallen === null && perceive(beast, feet, Math.hypot(movement.velocity.x, movement.velocity.z), beastData, () => true);
    const next = updateBeast(beast, sees, feet, beastData, DT, () => true);
    beast = keepGap(next.state, feet, beastData.bodyGap, () => true);
    const beastFeet = { x: beast.x, y: 0, z: beast.z };
    const target = { position: feet, radius: playerConfig.radius, height: playerConfig.height };
    if (next.struck && inReach(beastFeet, beast.facing, target, biteReach(beastData), beastData.attackHalfAngle)) {
      const hit = receiveHit(fighter, beastData.damage, beastFeet, feet, movement.facing, combatConfig);
      fighter = hit.state;
      if (hit.result === 'parried') beast = stunBeast(beast, beastData);
    }
    const blow = fighter.attack.kind && combatConfig[fighter.attack.kind];
    if (blow && inReach(feet, movement.facing, { position: beastFeet, radius: beastData.hurtRadius, height: beastData.height }, blow.reach, blow.halfAngle)) {
      const hit = registerHit(fighter.attack, 'wolf', combatConfig);
      if (hit.damage > 0) {
        fighter = { ...fighter, attack: hit.state };
        beast = hurtBeast(beast, hit.damage).state;
        if (blow.stuns) beast = stunBeast(beast, beastData);
      }
    }
  }
  const winner = beast.phase === 'down' ? 'player' : fighter.fallen !== null ? 'beast' : 'none';
  return { winner, seconds: step * DT, playerHp: fighter.hp, beastHp: beast.hp };
}

function quiet() {
  return { toggle: false, attackPressed: false, attackDown: false, special: null, blockDown: false, dodge: null, onGround: true };
}

/** So nah geht man heran, um sicher zu treffen. */
const CLOSE = 1.6;

/** Dauerklicken: herangehen und ohne Rücksicht klicken. */
export function clicker(interval: number): Style {
  let next = 0;
  return ({ time, distance }) => {
    const click = distance <= 2 && time >= next;
    if (click) next = time + interval;
    return { forward: distance > CLOSE ? 1 : 0, attack: click ? 'press' : undefined };
  };
}

/** Dauerklicken mit gehaltener Taste: ein schwerer Schlag nach dem anderen. */
export function hammerer(): Style {
  let until = 0;
  return ({ time, distance, fighter }) => {
    if (fighter.attack.phase === 'idle' && distance <= 2 && time > until) until = time + combatConfig.holdTime + 0.1;
    return { forward: distance > CLOSE ? 1 : 0, attack: time < until - 0.05 ? 'hold' : undefined };
  };
}

/**
 * Überlegt: abwehren (blocken oder spät ausweichen), nur dann schlagen, wenn der Schlag vor dem nächsten
 * Biss fertig ist, und Ausdauer für die Abwehr übrig lassen. Den Rhythmus des Tiers kennt man.
 */
export function careful(defence: 'block' | 'dodge'): Style {
  /** geschätzter Zeitpunkt des nächsten Bisses, null solange keiner absehbar ist */
  let bite: number | null = null;
  let dodged = false;
  return ({ time, distance, fighter, beast, beastSince, reaction }) => {
    const walk = distance > CLOSE ? 1 : 0;
    const idle = fighter.attack.phase === 'idle';
    const since = beastSince + reaction;
    if (beast === 'windup') {
      bite = time + beastData.windup - since;
      if (defence === 'block') return { block: true };
      const dodge = !dodged && idle && since >= beastData.windup - 0.2;
      dodged ||= dodge;
      return { dodge };
    }
    dodged = false;
    if (beast === 'strike') bite = time - since + beastData.strike + beastData.recover + beastData.windup;
    const open = beast === 'recover' || beast === 'strike' || beast === 'warn' || beast === 'stunned';
    const { windup, active, recover } = combatConfig.light;
    const fits = bite === null || bite - time >= windup + active + recover + 0.1;
    const guard = defence === 'block' ? beastData.damage * combatConfig.stamina.blockPerDamage : combatConfig.stamina.dodge;
    const enough = fighter.stamina.value >= combatConfig.stamina.light + guard;
    const click = open && fits && enough && idle && !fighter.press.held && distance <= 1.9;
    return { forward: walk, attack: click ? 'press' : undefined };
  };
}

/** Fester Zufall, damit die Tests immer dasselbe Ergebnis haben. */
export function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/**
 * Ein Mensch, der den Rhythmus nicht kennt: Er schlägt, sobald der Wolf nah ist, auch mitten in dessen Angriff,
 * blockt erst auf das Warnzeichen hin und verpasst es manchmal. Ausdauer beachtet er nicht.
 */
export function novice(seed: number, attention = 0.8): Style {
  const next = random(seed);
  let click = 0;
  let reacts = false;
  let before: BeastPhase = 'rest';
  return ({ time, distance, beast }) => {
    if (beast === 'windup' && before !== 'windup') reacts = next() < attention;
    before = beast;
    const block = reacts && (beast === 'windup' || beast === 'strike');
    const attack = !block && distance <= 2.1 && time >= click;
    if (attack) click = time + 0.45 + next() * 0.5;
    return { forward: distance > CLOSE ? 1 : 0, block, attack: attack ? 'press' : undefined };
  };
}

/** Eine Spezialattacke nach der anderen, ohne Rücksicht. */
export function spammer(special: Special): Style {
  let next = 0;
  return ({ time, distance }) => {
    const use = distance <= 2 && time >= next;
    if (use) next = time + 0.2;
    return { forward: distance > CLOSE ? 1 : 0, special: use ? special : undefined };
  };
}

export function rate(results: Result[], winner: Result['winner']): number {
  return results.filter((result) => result.winner === winner).length / results.length;
}
