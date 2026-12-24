import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { BeastState } from '../game/beast';
import { recoilOffset, type BeastPose, type BeastPoseConfig } from '../game/beastPose';
import { loft, type Ring } from './loft';

const BACK = Color4.FromHexString('#3f444bff');
const BELLY = Color4.FromHexString('#8b8a84ff');
const PAW = Color4.FromHexString('#5c5d5eff');
const WARNING = Color3.FromHexString('#c0301a');
const FLASH = new Color3(0.75, 0.72, 0.68);

const ring = (z: number, y: number, across: number, along: number): Ring => ({ at: [0, y, z], size: [across, along] });
/** Rumpf und Hals, vom Schwanzansatz bis zum Nacken, um die Mitte des Körpers (0,6 m hoch) */
const BODY = [
  ring(0.54, 0.05, 0.03, 0.04), ring(0.48, 0.03, 0.11, 0.14), ring(0.32, 0.0, 0.15, 0.19), ring(0.08, 0.01, 0.13, 0.16),
  ring(-0.16, 0.0, 0.17, 0.23), ring(-0.32, 0.03, 0.19, 0.26), ring(-0.46, 0.11, 0.15, 0.22), ring(-0.58, 0.2, 0.1, 0.15), ring(-0.64, 0.24, 0.06, 0.09),
];
const SKULL = [
  ring(0.1, 0.0, 0.07, 0.08), ring(0.02, 0.02, 0.12, 0.12), ring(-0.08, 0.02, 0.105, 0.1), ring(-0.16, -0.01, 0.062, 0.062),
  ring(-0.3, -0.03, 0.046, 0.042), ring(-0.36, -0.03, 0.03, 0.028),
];
const JAW = [ring(0.04, 0.0, 0.05, 0.03), ring(-0.1, -0.005, 0.042, 0.022), ring(-0.24, 0.0, 0.024, 0.014)];
const TAIL = [ring(0, 0, 0.035, 0.035), ring(0.14, -0.01, 0.075, 0.075), ring(0.32, -0.01, 0.07, 0.07), ring(0.48, 0, 0.015, 0.015)];
const stand = (y: number, z: number, across: number, along: number): Ring => ({ at: [0, y, z], size: [across, along] });
const LEGS = {
  front: {
    upper: [stand(0.08, 0, 0.05, 0.09), stand(-0.08, 0, 0.058, 0.08), stand(-0.29, 0.02, 0.036, 0.042)],
    lower: [stand(0.02, 0, 0.036, 0.04), stand(-0.22, 0, 0.028, 0.03), stand(-0.25, -0.02, 0.042, 0.06), stand(-0.29, -0.03, 0.042, 0.065)],
    /** Gelenke in Ruhe: Oberschenkel und Unterschenkel, in rad */
    rest: [0, 0],
  },
  back: {
    upper: [stand(0.08, 0.02, 0.05, 0.1), stand(-0.08, 0, 0.066, 0.11), stand(-0.3, 0, 0.034, 0.045)],
    lower: [stand(0.03, 0, 0.034, 0.045), stand(-0.22, 0, 0.026, 0.03), stand(-0.26, -0.02, 0.042, 0.06), stand(-0.3, -0.03, 0.042, 0.065)],
    rest: [-0.25, 0.25],
  },
} as const;
const HEIGHT = 0.6;
/** Versatz im Laufzyklus: Trab diagonal, Galopp vorn und hinten nacheinander */
const TROT = [0, 0.5, 0.5, 0];
const GALLOP = [0, 0.12, 0.5, 0.62];

/** Der Taubwolf aus einfachen Häuten mit Gelenken. Die Haltung gibt `game/beastPose.ts` vor. */
export function createBeastView(scene: Scene, name: string, look: BeastPoseConfig) {
  const root = new TransformNode(name, scene);
  const lean = new TransformNode(`${name}_lean`, scene);
  lean.parent = root;
  const body = new TransformNode(`${name}_body`, scene);
  body.parent = lean;
  const fur = new StandardMaterial(`${name}_fur`, scene);
  fur.specularColor = new Color3(0.04, 0.04, 0.04);
  const paint = (id: string, color: string, glow = false) => {
    const material = new StandardMaterial(`${name}_${id}`, scene);
    material.diffuseColor = Color3.FromHexString(color);
    material.specularColor = Color3.Black();
    if (glow) material.emissiveColor = Color3.FromHexString(color);
    return material;
  };
  const dark = paint('dark', '#17181a');
  const bone = paint('bone', '#d9d2bd');
  const eye = paint('eye', '#e0a52a', true);
  const meshes: Mesh[] = [];
  const put = (mesh: Mesh, parent: TransformNode, material: StandardMaterial, x = 0, y = 0, z = 0): Mesh => {
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.material = material;
    meshes.push(mesh);
    return mesh;
  };
  const joint = (id: string, parent: TransformNode, x: number, y: number, z: number): TransformNode => {
    const node = new TransformNode(`${name}_${id}`, scene);
    node.parent = parent;
    node.position.set(x, y, z);
    return node;
  };
  const skin = (id: string, rings: readonly Ring[], axis: 'y' | 'z', parent: TransformNode, back = BACK, belly = BELLY) =>
    put(loft(`${name}_${id}`, rings, axis, back, belly, scene), parent, fur);

  skin('torso', BODY, 'z', body);
  const head = joint('head', body, 0, 0.26, -0.62);
  skin('skull', SKULL, 'z', head);
  const jaw = joint('jaw', head, 0, -0.06, -0.08);
  skin('chin', JAW, 'z', jaw, PAW, BELLY);
  put(CreateSphere(`${name}_nose`, { diameter: 0.045, segments: 6 }, scene), head, dark, 0, -0.012, -0.36);
  const spike = (id: string, diameter: number, height: number) =>
    CreateCylinder(`${name}_${id}`, { diameterTop: 0, diameterBottom: diameter, height, tessellation: 5 }, scene);
  for (const side of [-1, 1]) {
    const ear = put(spike(`ear_${side}`, 0.085, 0.14), head, dark, side * 0.07, 0.15, 0.02);
    ear.scaling.z = 0.5;
    ear.rotation.z = -side * 0.2;
    put(CreateSphere(`${name}_eye_${side}`, { diameter: 0.03, segments: 6 }, scene), head, eye, side * 0.07, 0.045, -0.13);
    const fang = put(spike(`fang_${side}`, 0.018, 0.05), head, bone, side * 0.026, -0.075, -0.3);
    fang.rotation.x = Math.PI;
    put(spike(`tooth_${side}`, 0.015, 0.035), jaw, bone, side * 0.02, 0.025, -0.2);
  }
  const tail = joint('tail', body, 0, 0.07, 0.48);
  skin('brush', TAIL, 'z', tail);
  const legs = (['front', 'back'] as const).flatMap((end) =>
    [-1, 1].map((side) => {
      const shape = LEGS[end];
      const id = `${end}_${side}`;
      const upper = joint(`${id}_upper`, body, side * 0.1, -0.02, end === 'front' ? -0.3 : 0.36);
      skin(`${id}_thigh`, shape.upper, 'y', upper, PAW, PAW);
      const lower = joint(`${id}_lower`, upper, 0, -0.29, 0);
      skin(`${id}_shin`, shape.lower, 'y', lower, PAW, PAW);
      return { upper, lower, rest: shape.rest, front: end === 'front' };
    }),
  );

  return {
    meshes,
    /** `warn` von 0 bis 1: So stark glüht das Fell vor dem Biss. */
    update(state: BeastState, pose: BeastPose, ground: number, flashing: boolean, warn: number) {
      const recoil = recoilOffset(pose, look.recoil);
      root.position.set(state.x + recoil.x, ground, state.z + recoil.z);
      root.rotation.y = state.facing;
      // Der Stoß kippt den Körper vom Schlagenden weg, in Blickrichtung des Tiers gerechnet.
      const push = pose.recoil?.push ?? { x: 0, z: 0 };
      const ahead = -push.x * Math.sin(state.facing) - push.z * Math.cos(state.facing);
      const side = push.x * Math.cos(state.facing) - push.z * Math.sin(state.facing);
      const fall = pose.fall * pose.fall;
      lean.rotation.x = -ahead * recoil.tilt;
      lean.rotation.z = -side * recoil.tilt + (fall * Math.PI) / 2;
      lean.position.y = fall * 0.17;

      const run = pose.gait * pose.gallop;
      const wave = Math.sin(pose.stride * Math.PI * 2);
      const drop = pose.crouch * 0.17;
      body.position.set(0, (HEIGHT - drop) * (1 - fall) + pose.lift + run * 0.05 * wave, -pose.forward);
      body.rotation.x = pose.pitch + run * 0.09 * Math.cos(pose.stride * Math.PI * 2);
      head.rotation.x = pose.head - body.rotation.x * 0.6 - fall * 0.3;
      head.position.y = 0.26 - pose.crouch * 0.1;
      jaw.rotation.x = -pose.jaw * 0.6;
      tail.rotation.x = -pose.tail - 0.1 * run * wave;
      legs.forEach(({ upper, lower, rest, front }, i) => {
        const offset = TROT[i]! + (GALLOP[i]! - TROT[i]!) * pose.gallop;
        const angle = (pose.stride + offset) * Math.PI * 2;
        const swing = pose.gait * (0.45 + 0.3 * pose.gallop);
        // Geduckt knicken die Beine ein, im Sprung greifen die vorderen aus.
        const bend = pose.crouch * 0.75;
        const reach = Math.min(pose.lift * 5, 1) * (front ? 1 : -0.8);
        const lifted = Math.max(Math.cos(angle), 0) * pose.gait * 0.9;
        upper.rotation.x = rest[0] + Math.sin(angle) * swing + (front ? -bend : bend) + reach;
        lower.rotation.x = rest[1] + (front ? 2 * bend : -2 * bend) + (front ? -lifted : -lifted * 0.7) - body.rotation.x * 0.5;
      });
      fur.emissiveColor = flashing ? FLASH : WARNING.scale(warn * 0.55);
    },
  };
}
