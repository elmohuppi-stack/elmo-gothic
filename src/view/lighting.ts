import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Scene } from '@babylonjs/core/scene';
import type { RenderConfig } from '../data';

const SUN_DIRECTION = new Vector3(-0.45, -1, -0.3).normalize();
const SUN_DISTANCE = 30;

/** Ein Sonnenlicht mit Schatten, dessen Schattenbereich dem Spieler folgt. */
export function createLighting(scene: Scene, config: RenderConfig, casters: AbstractMesh[], receivers: AbstractMesh[]) {
  scene.clearColor = new Color4(0.55, 0.6, 0.64, 1);

  const sky = new HemisphericLight('sky', Vector3.Up(), scene);
  sky.intensity = 0.55;
  sky.groundColor = new Color3(0.25, 0.22, 0.18);

  const sun = new DirectionalLight('sun', SUN_DIRECTION, scene);
  sun.intensity = 0.9;
  sun.autoUpdateExtends = false;
  sun.orthoLeft = sun.orthoBottom = -config.shadowExtent / 2;
  sun.orthoRight = sun.orthoTop = config.shadowExtent / 2;
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = SUN_DISTANCE * 2;

  const shadows = new ShadowGenerator(config.shadowMapSize, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.bias = 0.002;
  shadows.normalBias = 0.02;
  for (const mesh of casters) shadows.addShadowCaster(mesh);
  for (const mesh of receivers) mesh.receiveShadows = true;

  return {
    follow(position: Vector3) {
      sun.position.copyFrom(SUN_DIRECTION).scaleInPlace(-SUN_DISTANCE).addInPlace(position);
    },
  };
}
