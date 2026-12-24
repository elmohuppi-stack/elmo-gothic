import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { Scene } from '@babylonjs/core/scene';
import type { Mood, RenderConfig } from '../data';
import { cullShadowCasters } from './shadowCasters';
import { createSkyDome } from './skyDome';

const SUN_DISTANCE = 30;

/** Ein Sonnenlicht mit Schatten, dessen Schattenbereich dem Spieler folgt. */
export function createLighting(scene: Scene, config: RenderConfig, casters: AbstractMesh[], receivers: AbstractMesh[]) {
  const sunDirection = new Vector3(0, -1, 0);
  scene.fogMode = Scene.FOGMODE_LINEAR;

  const sky = new HemisphericLight('sky', Vector3.Up(), scene);
  const dome = createSkyDome(scene);
  const sun = new DirectionalLight('sun', sunDirection, scene);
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
  cullShadowCasters(shadows, sun.position, sun.direction, config.shadowExtent / 2);
  // Instanzen übernehmen die Einstellung ihres Quellmeshes.
  for (const mesh of receivers) if (!(mesh instanceof InstancedMesh)) mesh.receiveShadows = true;

  return {
    /** Figuren, die erst nach dem Licht entstehen */
    addCasters(meshes: AbstractMesh[]) {
      for (const mesh of meshes) shadows.addShadowCaster(mesh);
    },
    apply(mood: Mood) {
      Vector3.FromArrayToRef(mood.sunDirection, 0, sunDirection);
      sunDirection.normalize();
      sun.direction.copyFrom(sunDirection);
      sun.diffuse = Color3.FromHexString(mood.sunColor);
      sun.intensity = mood.sunIntensity;
      sky.intensity = mood.ambientIntensity;
      sky.groundColor = Color3.FromHexString(mood.groundColor);
      scene.fogColor = Color3.FromHexString(mood.fogColor);
      scene.clearColor = Color4.FromColor3(scene.fogColor);
      // Der Horizont hat die Nebelfarbe, so verschwindet die Ferne ohne Kante.
      dome.setColors(scene.fogColor, Color3.FromHexString(mood.skyColor));
      scene.fogStart = mood.fogStart;
      scene.fogEnd = mood.fogEnd;
    },
    drift(seconds: number) {
      dome.setTime(seconds);
    },
    follow(position: Vector3) {
      sun.position.copyFrom(sunDirection).scaleInPlace(-SUN_DISTANCE).addInPlace(position);
    },
  };
}
