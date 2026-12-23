import HavokPhysics, { type HavokPhysicsWithBindings } from '@babylonjs/havok';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent';

export type HavokOptions = Parameters<typeof HavokPhysics>[0];

export async function loadHavok(options: HavokOptions): Promise<HavokPhysicsWithBindings> {
  return HavokPhysics(options);
}

export function enablePhysics(scene: Scene, havok: HavokPhysicsWithBindings, gravity: number): HavokPlugin {
  const plugin = new HavokPlugin(true, havok);
  scene.enablePhysics(new Vector3(0, -gravity, 0), plugin);
  // Die Szene rechnet nicht selbst: Die Schritte kommen aus FixedStepLoop.
  scene.physicsEnabled = false;
  return plugin;
}

export function stepPhysics(scene: Scene, dt: number): void {
  scene.getPhysicsEngine()?._step(dt);
}
