import type { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PhysicsRaycastResult } from '@babylonjs/core/Physics/physicsRaycastResult';
import type { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin';
import type { Scene } from '@babylonjs/core/scene';
import { COLLISION } from './collision';

/** Ist zwischen zwei Punkten keine Welt (Wand, Gelände)? Figuren zählen nicht. */
export function createSightCheck(scene: Scene): (from: Vector3, to: Vector3) => boolean {
  const physics = scene.getPhysicsEngine()?.getPhysicsPlugin() as HavokPlugin;
  const hit = new PhysicsRaycastResult();
  return (from, to) => {
    physics.raycast(from, to, hit, { collideWith: COLLISION.world });
    return !hit.hasHit;
  };
}
