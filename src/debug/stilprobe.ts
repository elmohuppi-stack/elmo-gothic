/**
 * Stilprobe (nur beim Entwickeln, `?stilprobe`): Kandidaten aus `assets-src/download/`
 * nebeneinander. Links Quaternius, rechts Poly Haven. Nach der Entscheidung E2 löschen.
 */
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/loaders/glTF/2.0';

const ROOT = `${import.meta.env.BASE_URL}_stilprobe/`;
const HOUSE = 'medieval-village-megakit/x/Medieval Village MegaKit[Standard]/glTF/';
const NATURE = 'stylized-nature-megakit/x/glTF/';
const OUTFIT = 'modular-character-outfits-fantasy/x/Modular Character Outfits - Fantasy[Standard]/Exports/glTF (Godot-Unreal)/Outfits/';
const HAVEN = 'polyhaven/';

/** Datei, x, y, z, Drehung in Grad, Größe */
type Item = [string, number, number, number, number?, number?];

/** Haus mit 4 × 4 m Grundfläche aus Bauteilen, Vorderseite nach +Z. */
function house(x: number, z: number): Item[] {
  const part = (name: string, dx: number, y: number, dz: number, turn = 0): Item => [HOUSE + name, x + dx, y, z + dz, turn];
  const walls: Item[] = [
    part('Wall_Plaster_Door_Round', -1, 0, 2),
    part('DoorFrame_Round_WoodDark', -1, 0, 2),
    part('Door_1_Round', -1.5, 0, 2),
    part('Wall_Plaster_Window_Wide_Round', 1, 0, 2),
    part('Window_Wide_Round1', 1, 0, 2),
    part('Wall_Plaster_Straight', -1, 0, -2, 180),
    part('Wall_Plaster_Straight', 1, 0, -2, 180),
  ];
  for (const dz of [-1, 1]) {
    walls.push(part('Wall_Plaster_Straight', -2, 0, dz, -90), part('Wall_Plaster_Straight', 2, 0, dz, 90));
  }
  const corners = [-2, 2].flatMap((dx) => [-2, 2].map((dz) => part('Corner_Exterior_Wood', dx, 0, dz)));
  return [
    ...walls,
    ...corners,
    part('Roof_RoundTiles_4x4', 0, 3, 0),
    part('Roof_Front_Brick4', 0, 3, 2),
    part('Roof_Front_Brick4', 0, 3, -2, 180),
    part('Prop_Chimney', 1.2, 3.6, -0.8),
  ];
}

const ITEMS: Item[] = [
  // Familie A
  ...house(-8, -5),
  [HOUSE + 'Prop_Wagon', -5, 0, 0, 30],
  [HOUSE + 'Prop_Crate', -5.6, 0, -2],
  [NATURE + 'CommonTree_1', -14, 0, -6],
  [NATURE + 'Pine_1', -4, 0, -11],
  [NATURE + 'Pine_1', -11, 0, -13, 140, 1.2],
  [NATURE + 'DeadTree_1', -14, 0, 2, 60, 0.8],
  [NATURE + 'Rock_Medium_1', -3.5, 0, -3],
  [NATURE + 'Bush_Common', -11, 0, -2],
  [NATURE + 'Grass_Common_Tall', -3, 0, 1, 0, 0.5],
  [NATURE + 'Grass_Common_Tall', -4, 0, -1, 70, 0.5],
  [NATURE + 'Grass_Common_Tall', -10, 0, 0, 200, 0.5],
  // Familie B
  [HAVEN + 'rock_moss_set_01/rock_moss_set_01_1k', 7, 0, -5],
  [HAVEN + 'fir_sapling/fir_sapling_1k', 3, 0, -1, 0, 1.6],
  [HAVEN + 'fir_sapling/fir_sapling_1k', 9, 0, -10, 110, 3],
];

/**
 * `mix`: Familie A plus Felsen und Waldboden aus B, ohne die Tannen aus B.
 * Der Waldboden stammt weiter aus B, weil A keinen passenden Boden hat.
 */
export async function buildStyleProbe(
  scene: Scene,
  variant: 'all' | 'mix' = 'all',
): Promise<{ casters: AbstractMesh[]; receivers: AbstractMesh[] }> {
  const containers = new Map<string, Promise<AssetContainer>>();
  const load = (file: string) => {
    let container = containers.get(file);
    if (!container) containers.set(file, (container = LoadAssetContainerAsync(encodeURI(`${ROOT}${file}.gltf`), scene)));
    return container;
  };
  const casters: AbstractMesh[] = [];
  const place = async ([file, x, y, z, turn = 0, size = 1]: Item) => {
    const copy = (await load(file)).instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    const anchor = new TransformNode('probe', scene);
    anchor.position.set(x, y, z);
    anchor.rotation.y = (turn * Math.PI) / 180;
    anchor.scaling.setAll(size);
    for (const node of copy.rootNodes) node.parent = anchor;
    casters.push(...anchor.getChildMeshes().filter((mesh) => mesh.getTotalVertices() > 0));
  };
  const chosen = ITEMS.filter(([file]) => variant === 'all' || !file.includes('fir_sapling'));
  await Promise.all(chosen.map(place));

  // Kleidung in A-Pose, bis die Animationen darauf übertragen sind
  await Promise.all([
    place([OUTFIT + 'Male_Peasant', -1.6, 0, 3]),
    place([OUTFIT + 'Male_Ranger', -3.2, 0, 3]),
  ]);

  const ground = CreateGround('probeGround', { width: 12, height: 22 }, scene);
  ground.position.set(7, 0.01, -3);
  const material = new PBRMaterial('forest', scene);
  const texture = (map: string) => {
    const result = new Texture(`${ROOT}${HAVEN}forrest_ground_01/textures/forrest_ground_01_${map}_1k.jpg`, scene);
    result.uScale = 6;
    result.vScale = 11;
    return result;
  };
  material.albedoTexture = texture('diff');
  material.bumpTexture = texture('nor_gl');
  material.metallic = 0;
  material.roughness = 1;
  ground.material = material;

  return { casters, receivers: [...casters, ground] };
}
