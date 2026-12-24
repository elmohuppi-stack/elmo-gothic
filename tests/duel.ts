/**
 * Zweikampf Figur gegen Taubwolf auf freiem Boden, aus denselben Regeln wie im Spiel und in derselben
 * Reihenfolge wie main.ts und combat.ts. Spielweisen sind kleine Programme mit menschlicher Reaktionszeit.
 */
import { beastData, combatConfig, playerConfig } from '../src/data';
import { biteReach, createBeast, hurtBeast, keepGap, perceive, updateBeast, type BeastPhase } from '../src/game/beast';
import { registerHit } from '../src/game/combat/attack';
import { aimYaw } from '../src/game/combat/aim';
import { dodgeDirection, restrictMove } from '../src/game/combat/control';
import { createFighterState, receiveHit, updateFighter, type FighterState } from '../src/game/combat/fighter';
import { inReach } from '../src/game/combat/reach';
import { turnTowards } from '../src/game/math';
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
}
export type Style = (view: View) => Keys;

export interface Setup {
  /** Startabstand in m */
  distance: number;
  /** Blickrichtung des Tiers beim Start in rad; 0 = zur Figur hin ist `Math.PI` */
  beastFacing: number;
  /** Reaktionszeit in s */
  reaction: number;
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
  let step = 0;

  for (; step * DT < limit && fighter.fallen === null && beast.phase !== 'down'; step++) {
    seen.push({ phase: beast.phase, time: beast.time });
    const late = seen[Math.max(seen.length - 1 - lag, 0)]!;
    const distance = Math.hypot(beast.x - feet.x, beast.z - feet.z);
    const keys = style({ time: step * DT, distance, fighter, beast: late.phase, beastSince: late.time, reaction: setup.reaction });
    const cameraYaw = Math.atan2(feet.x - beast.x, feet.z - beast.z);

    const move = { forward: keys.forward ?? 0, right: 0, sprint: false, walk: false, jump: Boolean(keys.dodge), cameraYaw, stance: true };
    const dodge = move.jump ? dodgeDirection(move) : null;
    movement = updateMovement(movement, restrictMove(fighter, move, combatConfig), GROUND, playerConfig, DT);
    feet.x += movement.velocity.x * DT;
    feet.z += movement.velocity.z * DT;

    const attackDown = keys.attack !== undefined;
    fighter = updateFighter(
      fighter,
      { toggle: false, attackPressed: attackDown && !attackWasDown, attackDown, blockDown: Boolean(keys.block), dodge, onGround: true },
      combatConfig,
      DT,
    );
    attackWasDown = attackDown;
    if (fighter.attack.phase === 'windup') movement.facing = turnTowards(movement.facing, aimYaw(feet, cameraYaw, { x: beast.x, y: 0, z: beast.z }, combatConfig.reach + beastData.hurtRadius, combatConfig.aimCone), playerConfig.turnSpeed * DT);

    const sees = fighter.fallen === null && perceive(beast, feet, Math.hypot(movement.velocity.x, movement.velocity.z), beastData, () => true);
    const next = updateBeast(beast, sees, feet, beastData, DT, () => true);
    beast = keepGap(next.state, feet, beastData.bodyGap, () => true);
    const beastFeet = { x: beast.x, y: 0, z: beast.z };
    const target = { position: feet, radius: playerConfig.radius, height: playerConfig.height };
    if (next.struck && inReach(beastFeet, beast.facing, target, biteReach(beastData), beastData.attackHalfAngle)) {
      fighter = receiveHit(fighter, beastData.damage, beastFeet, feet, movement.facing, combatConfig).state;
    }
    if (inReach(feet, movement.facing, { position: beastFeet, radius: beastData.hurtRadius, height: beastData.height }, combatConfig.reach, combatConfig.halfAngle)) {
      const hit = registerHit(fighter.attack, 'wolf', combatConfig);
      if (hit.damage > 0) {
        fighter = { ...fighter, attack: hit.state };
        beast = hurtBeast(beast, hit.damage).state;
      }
    }
  }
  const winner = beast.phase === 'down' ? 'player' : fighter.fallen !== null ? 'beast' : 'none';
  return { winner, seconds: step * DT, playerHp: fighter.hp, beastHp: beast.hp };
}

function quiet() {
  return { toggle: false, attackPressed: false, attackDown: false, blockDown: false, dodge: null, onGround: true };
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
    const open = beast === 'recover' || beast === 'strike' || beast === 'warn';
    const { windup, active, recover } = combatConfig.light;
    const fits = bite === null || bite - time >= windup + active + recover + 0.1;
    const guard = defence === 'block' ? beastData.damage * combatConfig.stamina.blockPerDamage : combatConfig.stamina.dodge;
    const enough = fighter.stamina.value >= combatConfig.stamina.light + guard;
    const click = open && fits && enough && idle && !fighter.press.held && distance <= 1.9;
    return { forward: walk, attack: click ? 'press' : undefined };
  };
}

export function rate(results: Result[], winner: Result['winner']): number {
  return results.filter((result) => result.winner === winner).length / results.length;
}
