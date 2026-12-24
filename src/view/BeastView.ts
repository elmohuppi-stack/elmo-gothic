import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { BeastPhase } from '../game/beast';

/** Platzhalter für das Tier, bis es ein Modell gibt: ein dunkler Körper mit Kopf. */
export function createBeastView(scene: Scene, name: string) {
  const root = new TransformNode(name, scene);
  const material = new StandardMaterial(`${name}_fur`, scene);
  material.diffuseColor = Color3.FromHexString('#4a4f56');
  material.specularColor = Color3.Black();
  const body = CreateBox(`${name}_body`, { width: 0.5, height: 0.45, depth: 1.0 }, scene);
  body.parent = root;
  body.position.y = 0.5;
  const head = CreateBox(`${name}_head`, { width: 0.3, height: 0.3, depth: 0.35 }, scene);
  head.parent = root;
  head.position.set(0, 0.62, -0.6);
  body.material = material;
  head.material = material;
  const warning = Color3.FromHexString('#b8431e');
  const dark = Color3.Black();
  const flash = Color3.White();

  return {
    /** Drohen und Ausholen leuchten rot: die Vorwarnung, die man lesen soll. */
    update(state: { phase: BeastPhase; x: number; z: number; facing: number; hp: number; time: number }, ground: number, flashing: boolean) {
      root.position.set(state.x, ground, state.z);
      root.rotation.y = state.facing;
      const down = state.phase === 'down';
      root.scaling.y = down ? 0.3 : 1;
      const warn = state.phase === 'warn' || state.phase === 'windup';
      const pulse = warn ? 0.5 + 0.5 * Math.sin(state.time * 18) : 0;
      material.emissiveColor = flashing ? flash : warn ? Color3.Lerp(dark, warning, pulse) : dark;
    },
  };
}
