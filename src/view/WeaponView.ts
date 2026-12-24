import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';

/** Die Stange liegt quer in der Faust, zur Fingerseite geneigt. Derselbe Winkel steht in tools/combat_clips.py. */
const BLADE_TILT = (20 * Math.PI) / 180;
/** Mitte der Faust, vom Handgelenk aus gesehen, in m */
const GRIP = { x: 0.02, y: 0.085, z: 0 };
/** Teile der Schürstange entlang der Stange (z), in m */
const PARTS = [
  { name: 'rod', width: 0.026, height: 0.026, depth: 0.98, y: 0, z: 0.35, color: '#262524', shine: 0.03 },
  { name: 'hook', width: 0.026, height: 0.13, depth: 0.03, y: -0.05, z: 0.83, color: '#33261f', shine: 0.03 },
  { name: 'grip', width: 0.036, height: 0.036, depth: 0.2, y: 0, z: -0.02, color: '#3a2417', shine: 0 },
] as const;

/** Wenzels Schürstange in der rechten Hand. Sie bewegt sich nur mit der Hand, den Schwung machen die Animationen. */
export function createWeaponView(scene: Scene, attachToHand: (node: TransformNode) => void) {
  const poker = new TransformNode('poker', scene);
  attachToHand(poker);
  poker.position.set(GRIP.x, GRIP.y, GRIP.z);
  poker.rotation.x = -BLADE_TILT;
  const meshes = PARTS.map(({ name, width, height, depth, y, z, color, shine }) => {
    const mesh = CreateBox(`poker_${name}`, { width, height, depth }, scene);
    mesh.parent = poker;
    mesh.position.set(0, y, z);
    const material = new StandardMaterial(`poker_${name}`, scene);
    material.diffuseColor = Color3.FromHexString(color);
    material.specularColor = new Color3(shine, shine, shine);
    mesh.material = material;
    return mesh;
  });

  return {
    node: poker,
    update(visible: boolean) {
      for (const mesh of meshes) mesh.setEnabled(visible);
    },
  };
}
