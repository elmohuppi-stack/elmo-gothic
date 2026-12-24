import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/core/Animations/animatable';
import type { Animatable } from '@babylonjs/core/Animations/animatable.core';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { Bone } from '@babylonjs/core/Bones/bone';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/loaders/glTF/2.0';
import { assetUrl } from '../engine/assetUrl';
import { CLIPS, type AnimationState, type Clip } from '../game/animation';
import { clipShare, COMBAT_CLIPS, motionShare, type BodyPart, type CombatClip, type CombatPose } from '../game/combat/pose';

const CLIP_NAMES: Record<Clip, string> = {
  idle: 'Idle_Loop',
  walk: 'Walk_Loop',
  run: 'Jog_Fwd_Loop',
  sprint: 'Sprint_Loop',
  air: 'Jump_Loop',
  land: 'Jump_Land',
};

const COMBAT_CLIP_NAMES: Record<CombatClip, string> = {
  ready: 'Sword_Ready',
  carry: 'Sword_Carry',
  light: 'Sword_Attack',
  backhand: 'Sword_Backhand',
  heavy: 'Sword_Heavy',
  thrust: 'Sword_Thrust',
  spin: 'Sword_Spin',
  counter: 'Sword_Counter',
  block: 'Sword_Block',
  dodge: 'Sword_Dodge',
  hurt: 'Hit_Chest',
  broken: 'Hit_Head',
  down: 'Death01',
};

/** Diese Clips beginnen alle mit demselben Fuß und werden im Gleichtakt gemischt. */
const GAITS: readonly Clip[] = ['walk', 'run', 'sprint'];
const KEEP_ALIVE = 0.0001;
/** Knochen der rechten Hand, an dem die Waffe hängt. */
const HAND = 'hand_r';
const SPINE = ['spine_01', 'spine_02', 'spine_03'];
const PARTS: readonly BodyPart[] = ['legs', 'torso', 'swordArm'];

function partOf(bone: string): BodyPart {
  if (/^(pelvis|thigh|calf|foot|ball)/.test(bone)) return 'legs';
  return /^(clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky).*_r$/.test(bone) ? 'swordArm' : 'torso';
}

export class CharacterView {
  readonly root: TransformNode;
  readonly meshes: AbstractMesh[];
  private readonly model: TransformNode;
  private readonly groups: Record<Clip, AnimationGroup>;
  private readonly combatGroups: Record<CombatClip, AnimationGroup>;
  private readonly hand: Bone;
  private readonly body: AbstractMesh;
  private readonly spine: TransformNode[];
  /** So weit dreht sich der Oberkörper gegen die Beine, damit das Schwert vorn bleibt, in rad. */
  private untwist = 0;
  private paused = false;

  private constructor(
    root: TransformNode,
    model: TransformNode,
    meshes: AbstractMesh[],
    groups: Record<Clip, AnimationGroup>,
    combatGroups: Record<CombatClip, AnimationGroup>,
    hand: Bone,
    body: AbstractMesh,
    spine: TransformNode[],
  ) {
    this.root = root;
    this.model = model;
    this.meshes = meshes;
    this.groups = groups;
    this.hand = hand;
    this.body = body;
    this.combatGroups = combatGroups;
    this.spine = spine;
    root.getScene().onAfterAnimationsObservable.add(() => this.straightenSpine());
  }

  static async load(scene: Scene, height: number): Promise<CharacterView> {
    const [model, library] = await Promise.all([
      LoadAssetContainerAsync(assetUrl('models/character/player.glb'), scene),
      LoadAssetContainerAsync(assetUrl('models/character/animations.glb'), scene, { pluginOptions: { gltf: { animationStartMode: 0 } } }),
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
    const find = (name: string): TransformNode => {
      const node = nodes.get(name);
      if (!node) throw new Error(`Knochen ${name} fehlt in der Figur`);
      return node;
    };
    const take = <T extends string>(names: Record<T, string>): Record<T, AnimationGroup> => {
      const entries = Object.entries<string>(names).map(([clip, name]) => {
        const source = library.animationGroups.find((group) => group.name === name);
        if (!source) throw new Error(`Animation ${name} fehlt`);
        return [clip, source.clone(clip, (target: { name: string }) => find(target.name))];
      });
      return Object.fromEntries(entries) as Record<T, AnimationGroup>;
    };
    const groups = take(CLIP_NAMES);
    const combatGroups = take(COMBAT_CLIP_NAMES);
    library.dispose();
    const skeleton = model.skeletons[0];
    const hand = skeleton?.bones.find((bone) => bone.name === HAND);
    const body = model.meshes.find((mesh) => mesh.skeleton === skeleton);
    if (!hand || !body) throw new Error(`Figur ohne Knochen ${HAND}`);
    return new CharacterView(root, turn, meshes, groups, combatGroups, hand, body, SPINE.map(find));
  }

  animate(state: AnimationState, pose: CombatPose, landClipRatio: number): void {
    const moving = 1 - state.layers.idle;
    const share = {} as Record<BodyPart, number>;
    for (const part of PARTS) share[part] = motionShare(pose, part, moving);
    this.model.position.y = state.lift * share.legs + pose.lift;
    this.root.rotation.x = -pose.lean.forward;
    this.root.rotation.z = -pose.lean.right;
    this.untwist = -state.twist * Math.min(pose.weights.ready + pose.weights.block, 1);
    this.model.rotation.y = Math.PI + state.twist + pose.turn;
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
      for (const bone of group.animatables) {
        const own = weight * share[partOf((bone.target as TransformNode).name)];
        bone.weight = gait ? Math.max(own, KEEP_ALIVE) : own;
      }
      if (clip === 'land') group.speedRatio = landClipRatio;
      // getLength() enthält das aktuelle Abspieltempo, gebraucht wird die Länge bei Tempo 1.
      else if (gait) group.speedRatio = ((group.getLength() * group.speedRatio) / state.cycle) * (state.backwards ? -1 : 1);
    }
    for (const clip of COMBAT_CLIPS) this.showCombatClip(clip, pose, moving);
  }

  /** Kampfclips laufen nicht selbst: Der Kampfzustand gibt in jedem Bild den Zeitpunkt vor. */
  private showCombatClip(clip: CombatClip, pose: CombatPose, moving: number): void {
    const group = this.combatGroups[clip];
    const shares = {} as Record<BodyPart, number>;
    for (const part of PARTS) shares[part] = clipShare(pose, clip, part, moving);
    if (Math.max(shares.legs, shares.torso, shares.swordArm) <= 0) {
      if (group.isStarted) group.stop();
      return;
    }
    if (!group.isStarted) {
      group.start(true);
      group.pause();
    }
    const fps = group.targetedAnimations[0]?.animation.framePerSecond ?? 60;
    const frame = clip === 'carry' ? group.from : Math.min(group.from + pose.times[clip] * fps, group.to);
    for (const bone of group.animatables as Animatable[]) {
      const weight = shares[partOf((bone.target as TransformNode).name)];
      if (weight <= 0) continue;
      bone.weight = weight;
      bone.goToFrame(frame, true);
    }
  }

  /** Beim Seitwärtsgehen drehen sich die Beine zur Seite, Brust und Schwert bleiben zum Gegner gerichtet. */
  private straightenSpine(): void {
    // Ohne laufende Animation schreibt niemand die Knochen neu, die Drehung würde sich aufsummieren.
    if (this.paused || Math.abs(this.untwist) < 0.001) return;
    for (const bone of this.spine) {
      const parent = bone.parent as TransformNode;
      const world = parent.computeWorldMatrix(true);
      const up = Vector3.TransformNormal(Vector3.Up(), Matrix.Invert(world)).normalize();
      // glTF ist gespiegelt eingehängt, dann dreht sich die Achse andersherum.
      const angle = (world.determinant() < 0 ? -this.untwist : this.untwist) / this.spine.length;
      bone.rotationQuaternion = Quaternion.RotationAxis(up, angle).multiply(bone.rotationQuaternion ?? Quaternion.Identity());
    }
  }

  /** Beim Pausieren hält auch die Figur an. */
  setPaused(paused: boolean): void {
    this.paused = paused;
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
