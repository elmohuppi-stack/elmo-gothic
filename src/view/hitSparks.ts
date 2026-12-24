import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import type { Scene } from '@babylonjs/core/scene';
import type { FeedbackConfig } from '../data';

export type SparkKind = 'hit' | 'parried' | 'blocked' | 'hurt';
const COLORS: Record<SparkKind, string> = { hit: '#f2d08a', parried: '#ffffff', blocked: '#cfe4ff', hurt: '#d8402a' };
const GRAVITY = 9;
const BURSTS = 3;

/** Splitter und Ringwelle am Trefferpunkt (nach dem Vorbild aus elmo-odyssey). Feste Zahl, wird wiederverwendet. */
export function createHitSparks(scene: Scene, config: FeedbackConfig) {
  const bursts = Array.from({ length: BURSTS }, (_, index) => {
    const material = new StandardMaterial(`spark_${index}`, scene);
    material.disableLighting = true;
    const sparks = Array.from({ length: config.sparkCount }, (_, i) => {
      const mesh = CreateBox(`spark_${index}_${i}`, { size: 0.045 }, scene);
      mesh.material = material;
      return { mesh, velocity: new Vector3() };
    });
    const glow = new StandardMaterial(`spark_ring_${index}`, scene);
    glow.disableLighting = true;
    const ring = CreateTorus(`spark_ring_${index}`, { diameter: 0.4, thickness: 0.03, tessellation: 24 }, scene);
    ring.material = glow;
    // Vorab übersetzen, sonst fehlen die Funken beim ersten Treffer.
    material.forceCompilation(sparks[0]!.mesh);
    glow.forceCompilation(ring);
    for (const mesh of [ring, ...sparks.map((spark) => spark.mesh)]) mesh.setEnabled(false);
    return { material, glow, sparks, ring, age: Infinity };
  });
  let next = 0;
  const show = (mesh: AbstractMesh, on: boolean) => {
    if (mesh.isEnabled() !== on) mesh.setEnabled(on);
  };

  return {
    /** `push` ist die Schlagrichtung in der Ebene, Länge 1. */
    burst(point: Vector3, push: { x: number; z: number }, kind: SparkKind) {
      const burst = bursts[next]!;
      next = (next + 1) % BURSTS;
      burst.age = 0;
      burst.material.emissiveColor = burst.glow.emissiveColor = Color3.FromHexString(COLORS[kind]);
      burst.sparks.forEach(({ mesh, velocity }, i) => {
        const angle = (i / burst.sparks.length) * Math.PI * 2;
        mesh.position.copyFrom(point);
        velocity.set(push.x * 2 + Math.cos(angle) * 1.6, 1.2 + (i % 3) * 0.8, push.z * 2 + Math.sin(angle) * 1.6);
      });
      burst.ring.position.copyFrom(point);
      // Der Ring steht quer zur Schlagrichtung.
      burst.ring.rotation.set(Math.PI / 2, Math.atan2(push.x, push.z), 0);
    },
    update(dt: number) {
      for (const burst of bursts) {
        burst.age += dt;
        const flying = burst.age < config.sparkTime;
        for (const { mesh, velocity } of burst.sparks) {
          show(mesh, flying);
          if (!flying) continue;
          velocity.y -= GRAVITY * dt;
          velocity.scaleAndAddToRef(dt, mesh.position);
          mesh.scaling.setAll(1 - burst.age / config.sparkTime);
        }
        const ringing = burst.age < config.ringTime;
        show(burst.ring, ringing);
        if (!ringing) continue;
        const share = burst.age / config.ringTime;
        burst.ring.scaling.setAll(0.6 + share * 1.8);
        burst.glow.alpha = 0.8 * (1 - share);
      }
    },
  };
}
