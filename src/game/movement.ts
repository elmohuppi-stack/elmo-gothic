import { approach2d, turnTowards, type Vec3 } from './math';

/** Eingabe eines Simulationsschritts, unabhängig von Tasten. */
export interface MoveInput {
  /** -1..1, positiv = vorwärts */
  forward: number;
  /** -1..1, positiv = rechts */
  right: number;
  sprint: boolean;
  /** nur im Schritt des Tastendrucks wahr */
  jump: boolean;
  /** Blickrichtung der Kamera; 0 = -Z, positiv = nach links gedreht */
  cameraYaw: number;
}

export interface Ground {
  state: 'ground' | 'sliding' | 'air';
  normal: Vec3;
  /** vor den Füßen liegt eine begehbare Stufe */
  step: boolean;
}

export interface MovementConfig {
  walkSpeed: number;
  sprintSpeed: number;
  acceleration: number;
  airAcceleration: number;
  turnSpeed: number;
  jumpHeight: number;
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
}

export function createMovementState(facing = 0): MovementState {
  return { velocity: { x: 0, y: 0, z: 0 }, facing, jumping: false, onGround: false };
}

export function updateMovement(
  state: MovementState,
  input: MoveInput,
  ground: Ground,
  config: MovementConfig,
  dt: number,
): MovementState {
  const jumping = state.jumping && state.velocity.y > 0;
  const moving = input.forward !== 0 || input.right !== 0;
  const climbing = ground.step && moving && !jumping;
  const onGround = (ground.state === 'ground' || climbing) && !jumping;

  const length = Math.hypot(input.forward, input.right);
  const scale = length > 1 ? 1 / length : 1;
  const forward = input.forward * scale;
  const right = input.right * scale;
  const sin = Math.sin(input.cameraYaw);
  const cos = Math.cos(input.cameraYaw);
  const speed = input.sprint ? config.sprintSpeed : config.walkSpeed;
  const target = {
    x: (-sin * forward + cos * right) * speed,
    z: (-cos * forward - sin * right) * speed,
  };

  const acceleration = onGround ? config.acceleration : config.airAcceleration;
  const horizontal = approach2d(state.velocity, target, acceleration * dt);

  let vertical: number;
  let nextJumping = jumping;
  let nextOnGround = onGround;
  if (onGround && input.jump) {
    vertical = Math.sqrt(2 * config.gravity * config.jumpHeight);
    nextJumping = true;
    nextOnGround = false;
  } else if (climbing) {
    vertical = config.stepClimbSpeed;
  } else if (onGround) {
    // Geschwindigkeit entlang der Bodenebene, damit Hänge weder bremsen noch abheben lassen.
    const n = ground.normal;
    vertical = n.y > 0 ? -(n.x * horizontal.x + n.z * horizontal.z) / n.y : 0;
  } else {
    vertical = Math.max(state.velocity.y - config.gravity * dt, -config.maxFallSpeed);
  }

  const facing =
    length > 0
      ? turnTowards(state.facing, Math.atan2(-target.x, -target.z), config.turnSpeed * dt)
      : state.facing;

  return {
    velocity: { x: horizontal.x, y: vertical, z: horizontal.z },
    facing,
    jumping: nextJumping,
    onGround: nextOnGround,
  };
}
