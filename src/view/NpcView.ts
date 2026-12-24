/** Ein stehender Bewohner: dieselbe Figur wie der Spieler, andere Kleiderfarbe, atmet im Stand. */
import '@babylonjs/core/Animations/animatable';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/loaders/glTF/2.0';
import { assetUrl } from '../engine/assetUrl';

export async function createNpcView(scene: Scene, id: string, position: Vector3, yaw: number, height: number, tint: string) {
  const [model, library] = await Promise.all([
    LoadAssetContainerAsync(assetUrl('models/character/player.glb'), scene),
    LoadAssetContainerAsync(assetUrl('models/character/animations.glb'), scene, { pluginOptions: { gltf: { animationStartMode: 0 } } }),
  ]);
  model.addAllToScene();

  const root = new TransformNode(id, scene);
  root.position.copyFrom(position);
  root.rotation.y = yaw;
  // glTF-Figuren schauen nach +Z, unsere Blickrichtung 0 ist -Z.
  const turn = new TransformNode(`${id}_model`, scene);
  turn.parent = root;
  turn.rotation.y = Math.PI;
  for (const node of model.rootNodes) node.parent = turn;
  const { min, max } = turn.getHierarchyBoundingVectors(true, (mesh) => mesh.name !== 'hair');
  turn.scaling.setAll(height / (max.y - min.y));

  for (const material of model.materials) {
    // Der Loader lädt sein PBR-Material selbst nach; ein fester Import vergrößerte das Hauptpaket um 200 KB.
    if (material.name.startsWith('MI_Peasant')) (material as PBRMaterial).albedoColor = Color3.FromHexString(tint).toLinearSpace().scale(2);
  }

  const nodes = new Map(model.transformNodes.map((node) => [node.name, node]));
  const idle = library.animationGroups.find((group) => group.name === 'Idle_Loop');
  if (!idle) throw new Error('Animation Idle_Loop fehlt');
  idle.clone(id, (target: { name: string }) => nodes.get(target.name) ?? target).start(true);
  library.dispose();

  return {
    meshes: model.meshes.filter((mesh) => mesh.getTotalVertices() > 0),
    /** Dreht sich zum Gegenüber, ohne Ziel zurück in die Ausgangsrichtung. */
    face(target: { x: number; z: number } | null, dt: number) {
      const wanted = target ? Math.atan2(-(target.x - position.x), -(target.z - position.z)) : yaw;
      const turnBy = Math.atan2(Math.sin(wanted - root.rotation.y), Math.cos(wanted - root.rotation.y));
      root.rotation.y += turnBy * Math.min(dt * 6, 1);
    },
  };
}
