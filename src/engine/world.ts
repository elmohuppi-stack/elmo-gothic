import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/loaders/glTF/2.0';
import type { WorldData } from '../data';
import { COLLISION } from './collision';

export interface LoadedWorld {
  /** Sichtbare Meshes aus der GLB-Datei. */
  meshes: AbstractMesh[];
  /** Marker nach ID, in Spielkoordinaten. */
  markers: Map<string, Vector3>;
}

/**
 * Lädt eine exportierte Welt: sichtbare Meshes aus der GLB-Datei, Kollision aus den Quadern.
 * Die Quader werden nicht gezeichnet, sie sind nur für die Physik da.
 */
export async function loadWorld(scene: Scene, world: WorldData, glbUrl: string): Promise<LoadedWorld> {
  const container = await LoadAssetContainerAsync(glbUrl, scene);
  container.addAllToScene();

  for (const box of world.collision) {
    const mesh = CreateBox(box.id, { width: box.size[0], height: box.size[1], depth: box.size[2] }, scene);
    mesh.position.copyFrom(Vector3.FromArray(box.position));
    mesh.isVisible = false;
    mesh.computeWorldMatrix(true);
    const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0 }, scene);
    aggregate.shape.filterMembershipMask = COLLISION.world;
  }

  const markers = new Map(world.markers.map((marker) => [marker.id, Vector3.FromArray(marker.position)]));
  return { meshes: container.meshes, markers };
}

export interface GroundTextures {
  /** Farbtextur. */
  color: string;
  /** Normalkarte im OpenGL-Format (Y nach oben). */
  normal: string;
}

/**
 * Legt eine gekachelte Bodentextur auf den Boden der Welt.
 * `metersPerTile` ist die Kachelgröße in Metern, die Textur wird in beide Richtungen wiederholt.
 */
export function applyGroundTexture(scene: Scene, world: LoadedWorld, urls: GroundTextures, metersPerTile: number): void {
  const ground = world.meshes.find((mesh) => mesh.name === 'boden_sicht');
  if (!ground) throw new Error('Welt ohne Boden „boden_sicht“');
  const tiles = (ground.getBoundingInfo().boundingBox.extendSize.x * 2) / metersPerTile;
  const color = new Texture(urls.color, scene);
  const normal = new Texture(urls.normal, scene);
  for (const texture of [color, normal]) {
    texture.uScale = tiles;
    texture.vScale = tiles;
  }
  const material = new StandardMaterial('ground', scene);
  material.diffuseTexture = color;
  material.bumpTexture = normal;
  material.specularColor = Color3.Black();
  ground.material = material;
}
