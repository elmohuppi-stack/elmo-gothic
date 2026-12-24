/** Kleine Dinge in der Welt: Tills Axt und das Lagerfeuer. */
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';

function paint(scene: Scene, name: string, color: string, glow = 0): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = Color3.FromHexString(color);
  material.specularColor = Color3.Black();
  material.emissiveColor = material.diffuseColor.scale(glow);
  return material;
}

/** Eine liegende Holzfälleraxt. */
export function createAxeView(scene: Scene, id: string, position: Vector3) {
  const root = new TransformNode(id, scene);
  root.position.copyFrom(position);
  root.rotation.y = 0.9;
  const handle = CreateBox(`${id}_stiel`, { width: 0.05, height: 0.045, depth: 0.82 }, scene);
  handle.material = paint(scene, `${id}_holz`, '#8a6236', 0.15);
  const head = CreateBox(`${id}_kopf`, { width: 0.24, height: 0.06, depth: 0.13 }, scene);
  head.position.set(0.07, 0, 0.36);
  head.material = paint(scene, `${id}_eisen`, '#8d949c', 0.15);
  for (const mesh of [handle, head]) {
    mesh.parent = root;
    mesh.position.y += 0.04;
  }
  return {
    setVisible(visible: boolean) {
      root.setEnabled(visible);
    },
  };
}

/** Flackernde Flammen mit einem Licht ohne Schatten (BAU.md §10). */
export function createFireView(scene: Scene, position: Vector3) {
  const flames = [
    { size: 0.55, width: 0.34, x: 0, z: 0, color: '#e2601a' },
    { size: 0.42, width: 0.22, x: 0.12, z: 0.06, color: '#f08a22' },
    { size: 0.36, width: 0.18, x: -0.11, z: -0.07, color: '#f6b23a' },
  ].map((flame, index) => {
    const mesh = CreateCylinder(`feuer_flamme_${index}`, { height: flame.size, diameterBottom: flame.width, diameterTop: 0, tessellation: 7 }, scene);
    const material = paint(scene, `feuer_${index}`, '#000000');
    material.emissiveColor = Color3.FromHexString(flame.color);
    material.disableLighting = true;
    material.alpha = 0.85;
    mesh.material = material;
    mesh.position.set(position.x + flame.x, position.y + 0.15 + flame.size / 2, position.z + flame.z);
    return { mesh, base: mesh.position.y, size: flame.size };
  });
  const light = new PointLight('feuer_licht', position.clone(), scene);
  light.position.y += 0.9;
  light.diffuse = Color3.FromHexString('#ff9a45');
  light.specular = Color3.Black();
  light.range = 9;
  let time = 0;
  return {
    update(dt: number) {
      time += dt;
      flames.forEach((flame, index) => {
        const flicker = 1 + 0.18 * Math.sin(time * (9 + index * 3.7)) + 0.09 * Math.sin(time * (23 + index * 5));
        flame.mesh.scaling.y = flicker;
        flame.mesh.position.y = flame.base + (flame.size * (flicker - 1)) / 2;
      });
      light.intensity = 0.9 + 0.12 * Math.sin(time * 11) + 0.08 * Math.sin(time * 27);
    },
  };
}
