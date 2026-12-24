import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PhysicsRaycastResult } from '@babylonjs/core/Physics/physicsRaycastResult';
import type { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin';
import type { Scene } from '@babylonjs/core/scene';
import { COLLISION } from './collision';

/** Höhe der Welt unter einem Punkt, in der Nähe von `nearY`. Ohne Boden: null. */
export function createGroundProbe(scene: Scene): (x: number, z: number, nearY: number) => number | undefined {
  const physics = scene.getPhysicsEngine()?.getPhysicsPlugin() as HavokPlugin;
  const hit = new PhysicsRaycastResult();
  return (x, z, nearY) => {
    physics.raycast(new Vector3(x, nearY + 3, z), new Vector3(x, nearY - 4, z), hit, { collideWith: COLLISION.world });
    return hit.hasHit ? hit.hitPointWorld.y : undefined;
  };
}
