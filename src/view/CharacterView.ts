import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/core/Animations/animatable';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/loaders/glTF/2.0';
import type { AppearanceConfig } from '../data';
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

export class CharacterView {
  readonly root: TransformNode;
  readonly meshes: AbstractMesh[];
  private readonly model: TransformNode;
  private readonly groups: Record<Clip, AnimationGroup>;
  private readonly appearance: AppearanceConfig;
  /** -1 ist die Glatze. */
  private hair = -1;
  private beard = false;

  private constructor(
    root: TransformNode,
    model: TransformNode,
    meshes: AbstractMesh[],
    groups: Record<Clip, AnimationGroup>,
    appearance: AppearanceConfig,
  ) {
    this.root = root;
    this.model = model;
    this.meshes = meshes;
    this.groups = groups;
    this.appearance = appearance;
    this.showHair();
  }

  static async load(scene: Scene, height: number, appearance: AppearanceConfig): Promise<CharacterView> {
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
    // Frisuren zählen nicht zur Körpergröße.
    const optional = new Set([appearance.beardMesh, ...appearance.hairStyles.map((style) => style.mesh)]);
    const { min, max } = turn.getHierarchyBoundingVectors(true, (mesh) => !optional.has(mesh.name));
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
    return new CharacterView(root, turn, meshes, groups, appearance);
  }

  nextHair(): void {
    this.hair = this.hair + 1 < this.appearance.hairStyles.length ? this.hair + 1 : -1;
    this.showHair();
  }

  toggleBeard(): void {
    this.beard = !this.beard;
    this.showHair();
  }

  /** Für die Messwerte, damit man die gewählte Frisur benennen kann. */
  get hairLabel(): string {
    const style = this.appearance.hairStyles[this.hair]?.label ?? 'Glatze';
    return this.beard ? `${style} mit Bart` : style;
  }

  private showHair(): void {
    const { hairStyles, beardMesh } = this.appearance;
    for (const mesh of this.meshes) {
      const style = hairStyles.findIndex((entry) => entry.mesh === mesh.name);
      if (style >= 0) mesh.setEnabled(style === this.hair);
      if (mesh.name === beardMesh) mesh.setEnabled(this.beard);
    }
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
