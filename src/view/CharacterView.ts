import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/core/Animations/animatable';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { Bone } from '@babylonjs/core/Bones/bone';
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
/** Knochen der rechten Hand, an dem die Waffe hängt. */
const HAND = 'hand_r';

export class CharacterView {
  readonly root: TransformNode;
  readonly meshes: AbstractMesh[];
  private readonly model: TransformNode;
  private readonly groups: Record<Clip, AnimationGroup>;
  private readonly hand: Bone;
  private readonly body: AbstractMesh;

  private constructor(
    root: TransformNode,
    model: TransformNode,
    meshes: AbstractMesh[],
    groups: Record<Clip, AnimationGroup>,
    hand: Bone,
    body: AbstractMesh,
  ) {
    this.root = root;
    this.model = model;
    this.meshes = meshes;
    this.groups = groups;
    this.hand = hand;
    this.body = body;
  }

  static async load(scene: Scene, height: number): Promise<CharacterView> {
    const [model, library] = await Promise.all([
      LoadAssetContainerAsync(`${BASE}player.glb`, scene),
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
    // Die Haare zählen nicht zur Körpergröße.
    const { min, max } = turn.getHierarchyBoundingVectors(true, (mesh) => mesh.name !== 'hair');
    turn.scaling.setAll(height / (max.y - min.y));
    for (const mesh of meshes) mesh.alwaysSelectAsActiveMesh = true;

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
    const skeleton = model.skeletons[0];
    const hand = skeleton?.bones.find((bone) => bone.name === HAND);
    const body = model.meshes.find((mesh) => mesh.skeleton === skeleton);
    if (!hand || !body) throw new Error(`Figur ohne Knochen ${HAND}`);
    return new CharacterView(root, turn, meshes, groups, hand, body);
  }

  animate(state: AnimationState, landClipRatio: number): void {
    this.model.position.y = state.lift;
    this.model.rotation.y = Math.PI + state.twist;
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
      else if (gait) group.speedRatio = ((group.getLength() * group.speedRatio) / state.cycle) * (state.backwards ? -1 : 1);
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

  /** Hängt einen Knoten an die rechte Hand: er folgt der Hand in jeder Animation. */
  attachToHand(node: TransformNode): void {
    node.attachToBone(this.hand, this.body);
  }

  setVisible(visible: boolean): void {
    for (const mesh of this.meshes) mesh.isVisible = visible;
  }
}
