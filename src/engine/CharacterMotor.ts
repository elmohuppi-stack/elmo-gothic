import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CharacterSupportedState, PhysicsCharacterController } from '@babylonjs/core/Physics/v2/characterController';
import { PhysicsRaycastResult } from '@babylonjs/core/Physics/physicsRaycastResult';
import type { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin';
import { PhysicsShapeCapsule } from '@babylonjs/core/Physics/v2/physicsShape';
import type { Scene } from '@babylonjs/core/scene';
import type { PlayerConfig } from '../data';
import { createMovementState, updateMovement, type Ground, type MoveInput, type MovementState } from '../game/movement';
import { COLLISION } from './collision';

const DOWN = Vector3.Down();
/** Abstand vor der Kapsel, in dem nach einer Stufe getastet wird */
const STEP_PROBE_AHEAD = 0.25;
/** größte Lücke zum Boden, die nach der Landung noch geschlossen wird */
const MAX_SNAP = 0.15;
const SNAP_SPEED = 1.5;

/** Verbindet die Bewegungsregeln mit dem Character Controller von Babylon. */
export class CharacterMotor {
  state: MovementState;
  private readonly controller: PhysicsCharacterController;
  private readonly config: PlayerConfig;
  private readonly gravity: Vector3;
  private readonly velocity = new Vector3();
  private readonly physics: HavokPlugin;
  private readonly probeFrom = new Vector3();
  private readonly probeTo = new Vector3();
  private readonly probeHit = new PhysicsRaycastResult();
  private readonly normal = new Vector3();

  /** @param feet Startpunkt der Füße */
  constructor(scene: Scene, config: PlayerConfig, feet: Vector3, facing: number) {
    this.config = config;
    this.physics = scene.getPhysicsEngine()?.getPhysicsPlugin() as HavokPlugin;
    this.gravity = new Vector3(0, -config.gravity, 0);
    this.state = createMovementState(facing);

    const half = config.height / 2 - config.radius;
    const shape = new PhysicsShapeCapsule(new Vector3(0, half, 0), new Vector3(0, -half, 0), config.radius, scene);
    shape.filterMembershipMask = COLLISION.player;
    this.controller = new PhysicsCharacterController(
      feet.add(new Vector3(0, config.height / 2, 0)),
      { shape, capsuleHeight: config.height, capsuleRadius: config.radius },
      scene,
    );
    this.controller.maxSlopeCosine = Math.cos((config.maxSlopeDegrees * Math.PI) / 180);
    this.controller.maxStepHeight = config.maxStepHeight;
    this.controller.maxCharacterSpeedForSolver = Math.max(config.maxFallSpeed, config.sprintSpeed);
  }

  update(input: MoveInput, dt: number): void {
    const support = this.controller.checkSupport(dt, DOWN);
    const ground: Ground = {
      state:
        support.supportedState === CharacterSupportedState.SUPPORTED
          ? 'ground'
          : support.supportedState === CharacterSupportedState.SLIDING
            ? 'sliding'
            : 'air',
      normal: this.groundNormal(support.averageSurfaceNormal),
      step: this.stepAhead(input),
    };
    this.state = updateMovement(this.state, input, ground, this.config, dt);
    const { x, y, z } = this.state.velocity;
    this.controller.setVelocity(this.velocity.set(x, y, z));
    this.controller.integrate(dt, support, this.gravity);

    // Was die Kollision weggenommen hat (Wand, Decke), darf sich nicht aufstauen.
    const actual = this.controller.getVelocity();
    if (!this.state.onGround) this.state.velocity.y = Math.min(this.state.velocity.y, actual.y);
    else if (!ground.step && ground.normal.y > 0.999) this.settle(dt);
  }

  /**
   * An einer Stufenkante meldet die runde Kapsel eine schräge Fläche. Würde die Bewegung
   * ihr folgen, flöge die Figur hoch. Darum zählt die Fläche senkrecht unter den Füßen.
   */
  private groundNormal(contact: Vector3): Vector3 {
    this.getFeetToRef(this.probeFrom);
    this.probeTo.copyFrom(this.probeFrom).y -= this.config.maxStepHeight;
    this.probeFrom.y += this.config.radius;
    this.physics.raycast(this.probeFrom, this.probeTo, this.probeHit, { collideWith: COLLISION.world });
    const below = this.probeHit.hitNormalWorld;
    // Kopie: der nächste Strahl überschreibt das Ergebnis.
    return this.normal.copyFrom(this.probeHit.hasHit && below.y >= this.controller.maxSlopeCosine ? below : contact);
  }

  /**
   * Der Character Controller steigt Stufen mit runder Kapsel nicht zuverlässig,
   * deshalb tasten wir selbst: ein Strahl von oben knapp vor die Füße.
   */
  private stepAhead(input: MoveInput): boolean {
    if (input.forward === 0 && input.right === 0 && !input.push) return false;
    const { x, z } = this.state.velocity;
    // Vor einer Stufe ist die Geschwindigkeit oft schon null, dann zählt die Blickrichtung.
    const speed = Math.hypot(x, z);
    const dirX = speed > 0.1 ? x / speed : -Math.sin(this.state.facing);
    const dirZ = speed > 0.1 ? z / speed : -Math.cos(this.state.facing);
    const reach = this.config.radius + STEP_PROBE_AHEAD;
    const feet = this.getFeetToRef(this.probeFrom);
    feet.x += dirX * reach;
    feet.z += dirZ * reach;
    this.probeTo.copyFrom(feet).y += 0.02;
    this.probeFrom.y += this.config.maxStepHeight + 0.05;
    this.physics.raycast(this.probeFrom, this.probeTo, this.probeHit, { collideWith: COLLISION.world });
    if (!this.probeHit.hasHit) return false;
    const height = this.probeHit.hitPointWorld.y - this.probeTo.y + 0.02;
    return this.probeHit.hitNormalWorld.y > 0.99 && height <= this.config.maxStepHeight;
  }

  /**
   * Der Controller meldet „am Boden“ schon knapp darüber und bewegt sich dann
   * nicht mehr nach unten. Auf ebenem Boden schließen wir die Lücke selbst.
   */
  private settle(dt: number): void {
    const feet = this.getFeetToRef(this.probeTo);
    this.probeFrom.copyFrom(feet).y += 0.05;
    this.probeTo.y -= MAX_SNAP;
    this.physics.raycast(this.probeFrom, this.probeTo, this.probeHit, { collideWith: COLLISION.world });
    if (!this.probeHit.hasHit) return;
    const gap = this.probeFrom.y - 0.05 - this.probeHit.hitPointWorld.y;
    if (gap <= 0.01) return;
    const position = this.controller.getPosition();
    this.probeFrom.copyFrom(position).y -= Math.min(gap - 0.01, SNAP_SPEED * dt);
    this.controller.setPosition(this.probeFrom);
  }

  /** Position der Füße. */
  getFeetToRef(result: Vector3): Vector3 {
    result.copyFrom(this.controller.getPosition());
    result.y -= this.config.height / 2;
    return result;
  }

  teleport(feet: Vector3, facing = this.state.facing): void {
    this.controller.setPosition(feet.add(new Vector3(0, this.config.height / 2, 0)));
    this.controller.setVelocity(Vector3.Zero());
    this.state = createMovementState(facing);
  }
}
