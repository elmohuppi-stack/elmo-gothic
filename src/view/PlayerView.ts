import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { PlayerConfig } from '../data';

/** Platzhalterfigur, bis in Phase 2 das Modell mit Skelett kommt. */
export class PlayerView {
  readonly root: TransformNode;
  readonly meshes: Mesh[];

  constructor(scene: Scene, config: PlayerConfig) {
    this.root = new TransformNode('playerView', scene);
    const body = CreateCapsule('playerBody', { radius: config.radius, height: config.height }, scene);
    body.position.y = config.height / 2;
    // Der „Schirm“ zeigt, wohin die Figur schaut (-Z).
    const visor = CreateBox('playerVisor', { width: 0.4, height: 0.14, depth: 0.2 }, scene);
    visor.position.set(0, config.height - 0.35, -config.radius);

    const cloth = new StandardMaterial('playerCloth', scene);
    cloth.diffuseColor = Color3.FromHexString('#b29a6b');
    cloth.specularColor = Color3.Black();
    const dark = new StandardMaterial('playerDark', scene);
    dark.diffuseColor = Color3.FromHexString('#2b2620');
    dark.specularColor = Color3.Black();
    body.material = cloth;
    visor.material = dark;

    this.meshes = [body, visor];
    for (const mesh of this.meshes) mesh.parent = this.root;
  }

  setVisible(visible: boolean): void {
    for (const mesh of this.meshes) mesh.isVisible = visible;
  }
}
