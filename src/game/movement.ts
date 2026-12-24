import { approach2d, turnTowards, type Vec3 } from './math';

/** Eingabe eines Simulationsschritts, unabhängig von Tasten. */
export interface MoveInput {
  /** -1..1, positiv = vorwärts */
  forward: number;
  /** -1..1, positiv = rechts */
  right: number;
  sprint: boolean;
  /** bewusst langsam gehen */
  walk: boolean;
  /** nur im Schritt des Tastendrucks wahr */
  jump: boolean;
  /** Blickrichtung der Kamera; 0 = -Z, positiv = nach links gedreht */
  cameraYaw: number;
  /** Kampfhaltung: der Blick bleibt in Kamerarichtung, die Figur geht zur Seite und rückwärts */
  stance?: boolean;
  /** Blickziel in Kampfhaltung statt der Kamerarichtung, gleiche Zählweise wie cameraYaw */
  face?: number;
  /** erzwungene Geschwindigkeit in der Ebene (Ausweichen, Rückstoß), ersetzt die Laufeingabe */
  push?: { x: number; z: number } | null;
}

export interface Ground {
  state: 'ground' | 'sliding' | 'air';
  normal: Vec3;
  /** vor den Füßen liegt eine begehbare Stufe */
  step: boolean;
}

export interface MovementConfig {
  walkSpeed: number;
  runSpeed: number;
  sprintSpeed: number;
  /** Tempo in Kampfhaltung */
  stanceSpeed: number;
  acceleration: number;
  airAcceleration: number;
  turnSpeed: number;
  jumpHeight: number;
  coyoteTime: number;
  jumpBufferTime: number;
  gravity: number;
  maxFallSpeed: number;
  stepClimbSpeed: number;
}

export interface MovementState {
  velocity: Vec3;
  /** Blickrichtung der Figur, gleiche Zählweise wie cameraYaw */
  facing: number;
  /** wahr vom Absprung bis zum Scheitelpunkt */
  jumping: boolean;
  onGround: boolean;
  /** Restzeit, in der nach dem Verlassen einer Kante noch gesprungen werden darf */
  coyote: number;
  /** Restzeit, in der ein zu früher Sprungdruck gemerkt bleibt */
  jumpBuffer: number;
}

export function createMovementState(facing = 0): MovementState {
  return { velocity: { x: 0, y: 0, z: 0 }, facing, jumping: false, onGround: false, coyote: 0, jumpBuffer: 0 };
}

export function updateMovement(
  state: MovementState,
  input: MoveInput,
  ground: Ground,
  config: MovementConfig,
  dt: number,
): MovementState {
  const jumping = state.jumping && state.velocity.y > 0;
  const moving = input.forward !== 0 || input.right !== 0 || Boolean(input.push);
  const climbing = ground.step && moving && !jumping;
  const onGround = (ground.state === 'ground' || climbing) && !jumping;

  const length = Math.hypot(input.forward, input.right);
  const scale = length > 1 ? 1 / length : 1;
  const forward = input.forward * scale;
  const right = input.right * scale;
  const sin = Math.sin(input.cameraYaw);
  const cos = Math.cos(input.cameraYaw);
  // Wer in Kampfhaltung sprintet, läuft davon: dann gilt wieder die Laufrichtung.
  const facingCamera = Boolean(input.stance) && !(input.sprint && length > 0);
  const jog = facingCamera ? config.stanceSpeed : config.runSpeed;
  const speed = input.walk ? config.walkSpeed : input.sprint ? config.sprintSpeed : jog;
  const target = {
    x: (-sin * forward + cos * right) * speed,
    z: (-cos * forward - sin * right) * speed,
  };

  const acceleration = onGround ? config.acceleration : config.airAcceleration;
  const horizontal = input.push ? { ...input.push } : approach2d(state.velocity, target, acceleration * dt);

  let vertical: number;
  let nextJumping = jumping;
  let nextOnGround = onGround;
  let coyote = onGround ? config.coyoteTime : Math.max(state.coyote - dt, 0);
  let jumpBuffer = input.jump ? Math.max(config.jumpBufferTime, dt) : Math.max(state.jumpBuffer - dt, 0);
  if (jumpBuffer > 0 && !jumping && (onGround || coyote > 0)) {
    vertical = Math.sqrt(2 * config.gravity * config.jumpHeight);
    nextJumping = true;
    nextOnGround = false;
    coyote = 0;
    jumpBuffer = 0;
  } else if (climbing) {
    vertical = config.stepClimbSpeed;
  } else if (onGround) {
    // Geschwindigkeit entlang der Bodenebene, damit Hänge weder bremsen noch abheben lassen.
    const n = ground.normal;
    vertical = n.y > 0 ? -(n.x * horizontal.x + n.z * horizontal.z) / n.y : 0;
  } else {
    vertical = Math.max(state.velocity.y - config.gravity * dt, -config.maxFallSpeed);
  }

  const goal = facingCamera ? (input.face ?? input.cameraYaw) : length > 0 ? Math.atan2(-target.x, -target.z) : state.facing;
  const facing = input.push ? state.facing : turnTowards(state.facing, goal, config.turnSpeed * dt);

  return {
    velocity: { x: horizontal.x, y: vertical, z: horizontal.z },
    facing,
    jumping: nextJumping,
    onGround: nextOnGround,
    coyote,
    jumpBuffer,
  };
}
