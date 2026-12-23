import { Color3 } from '@babylonjs/core/Maths/math.color';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/core/Animations/animatable';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/loaders/glTF/2.0';
import { CLIPS, type AnimationState, type Clip } from '../game/animation';

const BASE = `${import.meta.env.BASE_URL}assets/models/character/`;

const CLIP_NAMES: Record<Clip, string> = {
  idle: 'Idle_Loop',
  walk: 'Walk_Loop',
  run: 'Jog_Fwd_Loop',
  sprint: 'Sprint_Loop',
  air: 'Jump_Loop',
  land: 'Jump_Land',
};

/** Diese Clips beginnen alle mit demselben Fuß und werden im Gleichtakt gemischt. */
const GAITS: readonly Clip[] = ['walk', 'run', 'sprint'];
const KEEP_ALIVE = 0.0001;

/** Die Basisfigur ist unbekleidet bemalt; bis zu eigener Kleidung färben wir nach Knochen ein. */
const CLOTHES: { bones: RegExp; color: Color3; thickness: number }[] = [
  { bones: /^(spine|clavicle|upperarm|lowerarm)/, color: new Color3(0.36, 0.38, 0.3), thickness: 0.014 },
  { bones: /^(pelvis|thigh|calf)/, color: new Color3(0.2, 0.17, 0.14), thickness: 0.014 },
  { bones: /^(foot|ball)/, color: new Color3(0.11, 0.08, 0.06), thickness: 0.012 },
];
/** mittlerer Hautton der Textur; die Vertexfarbe wird damit verrechnet */
const SKIN = new Color3(0.65, 0.45, 0.31).toLinearSpace();

function dress(mesh: AbstractMesh): void {
  const indices = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const weights = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
  const bones = mesh.skeleton?.bones;
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  const normals = mesh.getVerticesData(VertexBuffer.NormalKind);
  if (!indices || !weights || !bones || !positions || !normals) return;
  const colors: number[] = [];
  for (let vertex = 0; vertex < weights.length; vertex += 4) {
    let strongest = vertex;
    for (let i = vertex + 1; i < vertex + 4; i++) if ((weights[i] ?? 0) > (weights[strongest] ?? 0)) strongest = i;
    const bone = bones[indices[strongest] ?? 0]?.name ?? '';
    const cloth = CLOTHES.find((entry) => entry.bones.test(bone));
    if (!cloth) {
      colors.push(1, 1, 1, 1);
      continue;
    }
    // Das PBR-Material multipliziert im linearen Farbraum.
    const target = cloth.color.toLinearSpace();
    colors.push(target.r / SKIN.r, target.g / SKIN.g, target.b / SKIN.b, 1);
    // Etwas nach außen, damit Stoff nicht wie aufgemalte Haut wirkt.
    const first = (vertex / 4) * 3;
    for (let axis = first; axis < first + 3; axis++) {
      positions[axis] = (positions[axis] ?? 0) + (normals[axis] ?? 0) * cloth.thickness;
    }
  }
  mesh.setVerticesData(VertexBuffer.PositionKind, positions);
  mesh.setVerticesData(VertexBuffer.ColorKind, colors);
  mesh.useVertexColors = true;
  mesh.hasVertexAlpha = false;
}

export class CharacterView {
  readonly root: TransformNode;
  readonly meshes: AbstractMesh[];
  private readonly model: TransformNode;
  private readonly groups: Record<Clip, AnimationGroup>;

  private constructor(
    root: TransformNode,
    model: TransformNode,
    meshes: AbstractMesh[],
    groups: Record<Clip, AnimationGroup>,
  ) {
    this.root = root;
    this.model = model;
    this.meshes = meshes;
    this.groups = groups;
  }

  static async load(scene: Scene, height: number): Promise<CharacterView> {
    const [model, library] = await Promise.all([
      LoadAssetContainerAsync(`${BASE}Superhero_Male_FullBody.gltf`, scene),
      LoadAssetContainerAsync(`${BASE}animations.glb`, scene, { pluginOptions: { gltf: { animationStartMode: 0 } } }),
    ]);
    model.addAllToScene();

    const root = new TransformNode('player', scene);
    // glTF-Figuren schauen nach +Z, unsere Blickrichtung 0 ist -Z.
    const turn = new TransformNode('playerModel', scene);
    turn.parent = root;
    turn.rotation.y = Math.PI;
    for (const node of model.rootNodes) node.parent = turn;

    const meshes = model.meshes.filter((mesh) => mesh.getTotalVertices() > 0);
    const { min, max } = turn.getHierarchyBoundingVectors();
    turn.scaling.setAll(height / (max.y - min.y));
    for (const mesh of meshes) {
      mesh.alwaysSelectAsActiveMesh = true;
      if (mesh.material?.name === 'MI_Superhero_Male') {
        dress(mesh);
        // Die Muskelzeichnung der Haut soll nicht durch den Stoff drücken.
        const material = mesh.material as PBRMaterial;
        if (material.bumpTexture) material.bumpTexture.level = 0.35;
      }
    }

    const nodes = new Map(model.transformNodes.map((node) => [node.name, node]));
    const groups = {} as Record<Clip, AnimationGroup>;
    for (const clip of CLIPS) {
      const source = library.animationGroups.find((group) => group.name === CLIP_NAMES[clip]);
      if (!source) throw new Error(`Animation ${CLIP_NAMES[clip]} fehlt`);
      groups[clip] = source.clone(clip, (target: { name: string }) => {
        const node = nodes.get(target.name);
        if (!node) throw new Error(`Knochen ${target.name} fehlt in der Figur`);
        return node;
      });
    }
    library.dispose();
    return new CharacterView(root, turn, meshes, groups);
  }

  animate(state: AnimationState, landClipRatio: number): void {
    this.model.position.y = state.lift;
    for (const clip of CLIPS) {
      const group = this.groups[clip];
      const gait = GAITS.includes(clip);
      // Gangarten laufen immer mit, sonst verlören sie den gemeinsamen Takt.
      const weight = gait ? Math.max(state.weights[clip], KEEP_ALIVE) : state.weights[clip];
      if (weight <= 0) {
        if (group.isStarted) group.stop();
        continue;
      }
      if (!group.isStarted) {
        group.start(clip !== 'land');
        const master = this.groups.walk.animatables[0];
        if (gait && clip !== 'walk' && master) group.syncAllAnimationsWith(master);
      }
      group.setWeightForAllAnimatables(weight);
      if (clip === 'land') group.speedRatio = landClipRatio;
      // getLength() enthält das aktuelle Abspieltempo, gebraucht wird die Länge bei Tempo 1.
      else if (gait) group.speedRatio = (group.getLength() * group.speedRatio) / state.cycle;
    }
  }

  /** Beim Pausieren hält auch die Figur an. */
  setPaused(paused: boolean): void {
    for (const group of Object.values(this.groups)) {
      if (!group.isStarted) continue;
      if (paused) group.pause();
      else group.play(group.loopAnimation);
    }
  }

  setVisible(visible: boolean): void {
    for (const mesh of this.meshes) mesh.isVisible = visible;
  }
}
