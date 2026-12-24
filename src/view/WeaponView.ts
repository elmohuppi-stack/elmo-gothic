import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { AttackConfig, AttackState } from '../game/combat/attack';

const LENGTH = 0.9;
/** Ruhehaltung: Die Klinge zeigt nach vorn oben. Die Hand zeigt mit der Fingerachse nach unten, daher um π gedreht. */
const REST = { x: Math.PI, y: 0 };
/** Leicht: waagerecht von rechts nach links. Schwer: von oben. */
const SWINGS = {
  light: { raised: { x: 0, y: -1.5 }, end: { x: 0, y: 1.3 } },
  heavy: { raised: { x: 2.2, y: 0 }, end: { x: -0.8, y: 0 } },
};

/**
 * Platzhalter für Waffe und Schlagbewegung, bis es Animationen gibt. Die Waffe hängt an der Hand;
 * ihr Schwung dreht nur sie, der Arm bleibt stehen.
 */
export function createWeaponView(scene: Scene, attachToHand: (node: TransformNode) => void, config: AttackConfig) {
  const pivot = new TransformNode('weaponPivot', scene);
  attachToHand(pivot);
  pivot.position.set(0, 0, 0);
  const stick = CreateBox('weapon', { width: 0.06, height: 0.08, depth: LENGTH }, scene);
  stick.parent = pivot;
  stick.position.z = -LENGTH / 2 - 0.15;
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
        pose = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      }
      pivot.rotation.set(pose.x, pose.y, 0);
      // Das Trefferfenster leuchtet, damit man das Timing sieht.
      material.emissiveColor = attack.phase === 'active' ? glow : dark;
    },
  };
}
