import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';

const MAX_SAMPLES = 32;
const OPACITY = 0.5;
/** Anfang und Ende des Bands auf der Klinge, vom Griff aus, in m */
const BASE = new Vector3(0, 0, 0.3);
const TIP = new Vector3(0, 0, 0.86);

/** Schweif der Klinge: ein Band, das nach kurzer Zeit verblasst (nach dem Vorbild aus elmo-odyssey). */
export function createSwingTrail(scene: Scene, blade: TransformNode, lifetime: number) {
  const samples: { base: Vector3; tip: Vector3; age: number }[] = [];
  const positions = new Float32Array(MAX_SAMPLES * 6);
  const colors = new Float32Array(MAX_SAMPLES * 8).fill(1);
  const indices: number[] = [];
  for (let i = 0; i < MAX_SAMPLES - 1; i++) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const mesh = new Mesh('swing_trail', scene);
  const data = new VertexData();
  Object.assign(data, { positions, colors, indices });
  data.applyToMesh(mesh, true);
  mesh.hasVertexAlpha = true;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.applyFog = false;
  const material = new StandardMaterial('swing_trail', scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.FromHexString('#fff2d8');
  material.backFaceCulling = false;
  mesh.material = material;
  // Vorab übersetzen, sonst fehlt der Schweif beim ersten Schlag.
  material.forceCompilation(mesh);
  mesh.isVisible = false;

  let active = false;
  let dt = 0;
  // Erst jetzt stehen die Knochen dieses Bilds fest, sonst hinge das Band ein Bild zurück.
  scene.onBeforeDrawPhaseObservable.add(() => {
    if (!mesh.isVisible) return;
    for (const sample of samples) sample.age += dt;
    while ((samples[0]?.age ?? 0) > lifetime) samples.shift();
    if (active) {
      const world = blade.computeWorldMatrix(true);
      samples.push({ base: Vector3.TransformCoordinates(BASE, world), tip: Vector3.TransformCoordinates(TIP, world), age: 0 });
      if (samples.length > MAX_SAMPLES) samples.shift();
    }
    for (let i = 0; i < MAX_SAMPLES; i++) {
      // Unbenutzte Ecken fallen auf die letzte Stelle zusammen und bleiben unsichtbar.
      const sample = samples[Math.min(i, samples.length - 1)];
      sample?.base.toArray(positions, i * 6);
      sample?.tip.toArray(positions, i * 6 + 3);
      colors[i * 8 + 3] = 0;
      colors[i * 8 + 7] = sample && samples.length > 1 ? OPACITY * (1 - sample.age / lifetime) : 0;
    }
    mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
    mesh.updateVerticesData(VertexBuffer.ColorKind, colors);
  });

  return {
    /** Einmal je Bild. `swinging` ist wahr, solange die Klinge trifft. */
    update(swinging: boolean, frameSeconds: number) {
      active = swinging;
      dt = frameSeconds;
      mesh.isVisible = swinging || samples.length > 0;
    },
    clear() {
      samples.length = 0;
      mesh.isVisible = false;
    },
  };
}
