import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { AttackConfig, AttackState } from '../game/combat/attack';

const LENGTH = 0.9;
/** Griff: die Klinge liegt in Fingerrichtung der Hand, der Griff sitzt in der Faust. */
const GRIP = 0.08;
interface Pose {
  x: number;
  y: number;
  z: number;
}
/** Ruhehaltung: Klinge entlang der Finger, ohne Drehung. */
const REST: Pose = { x: 0, y: 0, z: 0 };
/**
 * Schwung um die Querachsen der Hand, damit die Klinge sich quer zu sich selbst bewegt.
 * Leicht: seitlich durch. Schwer: von hinten über den Kopf nach vorn.
 */
const SWINGS: Record<'light' | 'heavy', { raised: Pose; end: Pose }> = {
  light: { raised: { x: 0, y: 0, z: -1.3 }, end: { x: 0, y: 0, z: 1.3 } },
  heavy: { raised: { x: -2.2, y: 0, z: 0 }, end: { x: 0.8, y: 0, z: 0 } },
};

/**
 * Platzhalter für Waffe und Schlagbewegung, bis es Animationen gibt. Die Waffe hängt an der Hand;
 * ihr Schwung dreht nur sie, der Arm bleibt stehen.
 */
export function createWeaponView(scene: Scene, attachToHand: (node: TransformNode) => void, config: AttackConfig) {
  const pivot = new TransformNode('weaponPivot', scene);
  attachToHand(pivot);
  const stick = CreateBox('weapon', { width: 0.06, height: LENGTH, depth: 0.08 }, scene);
  stick.parent = pivot;
  stick.position.y = GRIP + LENGTH / 2;
  const material = new StandardMaterial('weapon', scene);
  material.diffuseColor = new Color3(0.55, 0.55, 0.58);
  stick.material = material;
  const glow = new Color3(0.7, 0.25, 0.1);
  const dark = Color3.Black();

  return {
    update(drawn: boolean, attack: AttackState, visible: boolean) {
      stick.setEnabled(drawn && visible);
      let pose = REST;
      if (attack.kind && attack.phase !== 'idle') {
        const t = Math.min(attack.time / config[attack.kind][attack.phase], 1);
        const { raised, end } = SWINGS[attack.kind];
        const [from, to] = attack.phase === 'windup' ? [REST, raised] : attack.phase === 'active' ? [raised, end] : [end, REST];
        pose = {
          x: from.x + (to.x - from.x) * t,
          y: from.y + (to.y - from.y) * t,
          z: from.z + (to.z - from.z) * t,
        };
      }
      pivot.rotation.set(pose.x, pose.y, pose.z);
      // Das Trefferfenster leuchtet, damit man das Timing sieht.
      material.emissiveColor = attack.phase === 'active' ? glow : dark;
    },
  };
}
