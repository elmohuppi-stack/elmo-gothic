import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Scene } from '@babylonjs/core/scene';
import { natureConfig } from '../data';
import { createWildlife } from './wildlife';
import { WindSway, type WindClock } from './windSway';

export interface Nature {
  /** `seconds` ist die vergangene Spielzeit seit dem letzten Bild (0 im Menü). Gibt die Uhr zurück. */
  update(seconds: number, night: boolean): number;
}

/** Bringt Bewegung in die geladene Welt: Wind im Laub, Tiere und Rauch. */
export function createNature(scene: Scene, meshes: readonly AbstractMesh[]): Nature {
  const clock: WindClock = { seconds: 0 };
  for (const material of scene.materials) {
    const strength = natureConfig.sway[material.name];
    if (strength) new WindSway(material, strength, clock);
  }

  // Schmetterlinge fliegen um die Büsche, die Haus und Weg am nächsten stehen.
  const flowers = meshes
    .filter((mesh) => mesh.name.startsWith('busch_'))
    .map((mesh) => {
      const box = mesh.getBoundingInfo().boundingBox;
      return box.centerWorld.clone().set(box.centerWorld.x, box.maximumWorld.y, box.centerWorld.z);
    })
    .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  const chimneyBox = meshes.find((mesh) => mesh.name.startsWith('Prop_Chimney'))?.getBoundingInfo().boundingBox;
  const chimney = chimneyBox?.centerWorld.clone().set(chimneyBox.centerWorld.x, chimneyBox.maximumWorld.y, chimneyBox.centerWorld.z);
  const wildlife = createWildlife(scene, natureConfig, flowers, chimney);
  const smoke = new Color3();
  const white = Color3.White();

  return {
    update(seconds, night) {
      clock.seconds += seconds;
      // Heller als der Dunst, aber nachts nicht leuchtend.
      Color3.LerpToRef(scene.fogColor, white, night ? 0.1 : 0.45, smoke);
      wildlife.update(clock.seconds, night, smoke);
      return clock.seconds;
    },
  };
}
