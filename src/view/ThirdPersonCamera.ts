import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { ShapeCastResult } from '@babylonjs/core/Physics/shapeCastResult';
import type { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin';
import { PhysicsShapeSphere } from '@babylonjs/core/Physics/v2/physicsShape';
import type { Scene } from '@babylonjs/core/scene';
import type { CameraConfig } from '../data';
import { COLLISION } from '../engine/collision';

/** Verfolgerkamera, die vor Wänden näher an die Figur rückt. */
export class ThirdPersonCamera {
  readonly camera: TargetCamera;
  yaw = 0;
  pitch: number;
  /** tatsächlicher Abstand nach der Kollision */
  distance: number;
  private readonly config: CameraConfig;
  private readonly physics: HavokPlugin;
  private readonly probe: PhysicsShapeSphere;
  private readonly rotation = Quaternion.Identity();
  private readonly target = new Vector3();
  private readonly desired = new Vector3();
  private readonly castStart = new ShapeCastResult();
  private readonly castHit = new ShapeCastResult();
  private initialised = false;

  constructor(scene: Scene, config: CameraConfig, yaw: number) {
    this.config = config;
    this.yaw = yaw;
    this.pitch = config.startPitch;
    this.distance = config.distance;
    this.camera = new TargetCamera('camera', Vector3.Zero(), scene);
    this.camera.fov = config.fieldOfView;
    this.camera.minZ = 0.05;
    this.camera.maxZ = 200;
    this.physics = scene.getPhysicsEngine()?.getPhysicsPlugin() as HavokPlugin;
    this.probe = new PhysicsShapeSphere(Vector3.Zero(), config.collisionRadius, scene);
    this.probe.filterMembershipMask = COLLISION.player;
    this.probe.filterCollideMask = COLLISION.world;
  }

  /** Springt ohne Nachlauf hinter die Figur, nach dem Versetzen. */
  reset(yaw: number): void {
    this.yaw = yaw;
    this.pitch = this.config.startPitch;
    this.distance = this.config.distance;
    this.initialised = false;
  }

  rotate(mouseX: number, mouseY: number): void {
    this.turn(mouseX * this.config.sensitivity, mouseY * this.config.sensitivity);
  }

  rotateStick(x: number, y: number, dt: number): void {
    this.turn(x * this.config.gamepadSpeed * dt, y * this.config.gamepadSpeed * dt);
  }

  /** `direction` von -1 (links) bis 1 (rechts). */
  rotateKeys(direction: number, dt: number): void {
    this.turn(direction * this.config.keyTurnSpeed * dt, 0);
  }

  private turn(right: number, down: number): void {
    const { minPitch, maxPitch } = this.config;
    this.yaw -= right;
    this.pitch = Math.min(Math.max(this.pitch + down, minPitch), maxPitch);
  }

  update(feet: Vector3, dt: number): void {
    const { targetHeight, heightFollowSpeed, returnSpeed } = this.config;
    const height = feet.y + targetHeight;
    // Höhe weich nachführen, damit Stufen und Sprünge die Kamera nicht rucken lassen.
    const y = this.initialised ? this.target.y + (height - this.target.y) * (1 - Math.exp(-heightFollowSpeed * dt)) : height;
    this.target.set(feet.x, y, feet.z);
    this.initialised = true;

    const flat = Math.cos(this.pitch);
    this.desired
      .set(Math.sin(this.yaw) * flat, Math.sin(this.pitch), Math.cos(this.yaw) * flat)
      .scaleInPlace(this.config.distance)
      .addInPlace(this.target);

    this.castStart.reset();
    this.castHit.reset();
    this.physics.shapeCast(
      {
        shape: this.probe,
        rotation: this.rotation,
        startPosition: this.target,
        endPosition: this.desired,
        shouldHitTriggers: false,
      },
      this.castStart,
      this.castHit,
    );
    const allowed = this.castHit.hasHit ? this.config.distance * this.castHit.hitFraction : this.config.distance;
    // Sofort heranrücken, langsam zurückweichen.
    this.distance =
      allowed < this.distance ? allowed : this.distance + (allowed - this.distance) * (1 - Math.exp(-returnSpeed * dt));

    Vector3.LerpToRef(this.target, this.desired, this.distance / this.config.distance, this.camera.position);
    this.camera.setTarget(this.target);
  }
}
