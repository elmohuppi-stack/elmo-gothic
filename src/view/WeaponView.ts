import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';

/** Die Klinge liegt quer in der Faust, zur Fingerseite geneigt. Derselbe Winkel steht in tools/combat_clips.py. */
const BLADE_TILT = (20 * Math.PI) / 180;
/** Mitte der Faust, vom Handgelenk aus gesehen, in m */
const GRIP = { x: 0.02, y: 0.085, z: 0 };
/** Teile des Schwerts entlang der Klinge (z), in m */
const PARTS = [
  { name: 'blade', width: 0.012, height: 0.05, depth: 0.78, z: 0.47, color: '#565b62', shine: 0.12 },
  { name: 'guard', width: 0.03, height: 0.19, depth: 0.03, z: 0.08, color: '#5a4a30', shine: 0.1 },
  { name: 'grip', width: 0.028, height: 0.032, depth: 0.19, z: -0.02, color: '#3a2417', shine: 0 },
  { name: 'pommel', width: 0.04, height: 0.05, depth: 0.04, z: -0.13, color: '#5a4a30', shine: 0.1 },
] as const;

/** Einfaches Schwert in der rechten Hand. Es bewegt sich nur mit der Hand, den Schwung machen die Animationen. */
export function createWeaponView(scene: Scene, attachToHand: (node: TransformNode) => void) {
  const sword = new TransformNode('sword', scene);
  attachToHand(sword);
  sword.position.set(GRIP.x, GRIP.y, GRIP.z);
  sword.rotation.x = -BLADE_TILT;
  const meshes = PARTS.map(({ name, width, height, depth, z, color, shine }) => {
    const mesh = CreateBox(`sword_${name}`, { width, height, depth }, scene);
    mesh.parent = sword;
    mesh.position.z = z;
    const material = new StandardMaterial(`sword_${name}`, scene);
    material.diffuseColor = Color3.FromHexString(color);
    material.specularColor = new Color3(shine, shine, shine);
    mesh.material = material;
    return mesh;
  });

  return {
    node: sword,
    update(visible: boolean) {
      for (const mesh of meshes) mesh.setEnabled(visible);
    },
  };
}
