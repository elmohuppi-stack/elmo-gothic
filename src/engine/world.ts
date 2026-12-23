import { LoadAssetContainerAsync, type LoadAssetContainerOptions } from '@babylonjs/core/Loading/sceneLoader';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/loaders/glTF/2.0';
import type { WorldData } from '../data';
import { COLLISION } from './collision';
import { mergeIntoThinInstances } from './vegetation';

/** Kleinbewuchs, der ohne Einzelprüfung als Thin Instances gezeichnet wird. */
const THIN_PREFIXES = ['gras_', 'stein_'];
/** Diese Meshes werfen keine Schatten: Boden, Wasser, Kleinbewuchs und ferner Wald. */
const NO_SHADOW = /^(boden|bach|gras_|stein_|baum_mittel|baum_fern)/;

export interface LoadedWorld {
  /** Sichtbare Meshes aus der GLB-Datei. */
  meshes: AbstractMesh[];
  /** Davon die Meshes, die Schatten werfen sollen. */
  casters: AbstractMesh[];
  /** Marker nach ID, in Spielkoordinaten. */
  markers: Map<string, Vector3>;
}

/**
 * Lädt eine exportierte Welt: sichtbare Meshes aus der GLB-Datei, Kollision aus den Quadern und
 * beim Gelände aus dem Mesh selbst. Die Quader werden nicht gezeichnet, sie sind nur für die Physik da.
 * `source` ist eine URL oder der Inhalt der Datei (Tests).
 */
export async function loadWorld(
  scene: Scene,
  world: WorldData,
  source: string | Uint8Array,
  options: LoadAssetContainerOptions = {},
): Promise<LoadedWorld> {
  const container = await LoadAssetContainerAsync(source, scene, options);
  container.addAllToScene();

  for (const box of world.collision) {
    const mesh = CreateBox(box.id, { width: box.size[0], height: box.size[1], depth: box.size[2] }, scene);
    mesh.position.copyFrom(Vector3.FromArray(box.position));
    mesh.isVisible = false;
    mesh.computeWorldMatrix(true);
    const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0 }, scene);
    aggregate.shape.filterMembershipMask = COLLISION.world;
  }
  if (world.terrain) addTerrainCollision(scene, container.meshes, world.terrain);

  const meshes = mergeIntoThinInstances(container.meshes, THIN_PREFIXES);
  for (const mesh of meshes) {
    // Eckfarben aus Blender tragen einen Alphakanal. Babylon zeichnet solche Meshes sonst als
    // durchsichtig: ohne Tiefenpuffer überdecken ferne Hänge dann nahe als helle Bänder.
    // Echte Transparenz (Fensterglas, Blätter) kommt aus dem Material.
    if (mesh instanceof Mesh) mesh.hasVertexAlpha = false;
    mesh.freezeWorldMatrix(); // Nichts in der Welt bewegt sich.
  }
  const casters = meshes.filter((mesh) => mesh.getTotalVertices() > 0 && !NO_SHADOW.test(mesh.name));
  const markers = new Map(world.markers.map((marker) => [marker.id, Vector3.FromArray(marker.position)]));
  return { meshes, casters, markers };
}

function addTerrainCollision(scene: Scene, meshes: AbstractMesh[], name: string): void {
  const terrain = meshes.find((mesh) => mesh.name === name);
  if (!(terrain instanceof Mesh)) throw new Error(`Welt ohne Geländemesh „${name}“`);
  terrain.computeWorldMatrix(true);
  const aggregate = new PhysicsAggregate(terrain, PhysicsShapeType.MESH, { mass: 0 }, scene);
  aggregate.shape.filterMembershipMask = COLLISION.world;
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
  // Weltmaß: der Knoten aus der GLB-Datei kann skaliert sein.
  const tiles = (ground.getBoundingInfo().boundingBox.extendSizeWorld.x * 2) / metersPerTile;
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
