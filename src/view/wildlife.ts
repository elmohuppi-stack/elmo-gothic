import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Scene } from '@babylonjs/core/scene';
import type { NatureConfig } from '../data/natureSchema';

/** Viele Kopien eines kleinen Meshes, die je Bild neu gestellt werden. */
class Swarm {
  private readonly buffer: Float32Array;
  private readonly matrix = Matrix.Identity();
  private readonly scale = new Vector3();
  private readonly turn = new Quaternion();
  private readonly at = new Vector3();

  constructor(readonly mesh: Mesh, count: number) {
    this.buffer = new Float32Array(count * 16);
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.thinInstanceSetBuffer('matrix', this.buffer, 16, false);
  }

  place(index: number, x: number, y: number, z: number, yaw: number, roll: number, size: number): void {
    this.scale.setAll(size);
    Quaternion.RotationYawPitchRollToRef(yaw, 0, roll, this.turn);
    Matrix.ComposeToRef(this.scale, this.turn, this.at.set(x, y, z), this.matrix);
    this.matrix.copyToArray(this.buffer, index * 16);
  }

  commit(): void {
    this.mesh.thinInstanceBufferUpdated('matrix');
  }
}

function flatMaterial(scene: Scene, name: string, color: Color3): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.disableLighting = true;
  material.emissiveColor = color;
  material.backFaceCulling = false;
  return material;
}

/** Ein Flügel als Dreieck, Ansatz im Ursprung, Spitze nach +x. */
function wing(scene: Scene, name: string, length: number, depth: number, color: Color3): Mesh {
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = [0, 0, depth, 0, 0, -depth, length, 0, -depth * 0.4];
  data.indices = [0, 1, 2];
  data.applyToMesh(mesh);
  mesh.material = flatMaterial(scene, name, color);
  return mesh;
}

/** Beide Flügel eines Tiers; der linke ist der gedrehte rechte. */
function wings(swarm: Swarm, i: number, x: number, y: number, z: number, yaw: number, flap: number): void {
  swarm.place(i * 2, x, y, z, yaw, flap, 1);
  swarm.place(i * 2 + 1, x, y, z, yaw + Math.PI, flap, 1);
}

export interface Wildlife {
  /** `smoke` ist die Farbe des Rauchs zur Tageszeit. */
  update(seconds: number, night: boolean, smoke: Color3): void;
}

/** Vögel, Schmetterlinge und Rauch ohne Spielwirkung (Vorlage: elmo-skyrim). */
export function createWildlife(scene: Scene, config: NatureConfig, flowers: readonly Vector3[], chimney: Vector3 | undefined): Wildlife {
  const birds = new Swarm(wing(scene, 'birds', 0.55, 0.15, new Color3(0.12, 0.13, 0.16)), config.birds.count * 2);
  // Jede Farbe braucht ein eigenes Mesh: Thin Instances teilen sich das Material.
  const butterflies = config.butterflies.colors.map((hex, color) => {
    const homes = flowers.filter((_, i) => i % config.butterflies.colors.length === color);
    const count = Math.min(homes.length, Math.ceil(config.butterflies.count / config.butterflies.colors.length));
    const swarm = new Swarm(wing(scene, `butterflies_${color}`, 0.11, 0.07, Color3.FromHexString(hex)), Math.max(count, 1) * 2);
    return { swarm, homes: homes.slice(0, count), color };
  });

  const puffs = chimney ? config.smokePuffs : 0;
  const puff = CreateIcoSphere('smoke', { radius: 0.22, subdivisions: 1 }, scene);
  const smokeMaterial = flatMaterial(scene, 'smoke', Color3.Gray());
  smokeMaterial.alpha = 0.16;
  puff.material = smokeMaterial;
  puff.setEnabled(puffs > 0);
  const smoke = new Swarm(puff, Math.max(puffs, 1));

  return {
    update(t, night, smokeColor) {
      birds.mesh.setEnabled(!night);
      for (let i = 0; !night && i < config.birds.count; i++) {
        // Zwei Schwärme kreisen gegenläufig; Abstand und Höhe streuen je Vogel.
        const flock = i % 2;
        const spread = (i * 0.618) % 1;
        const angle = t * (flock ? -0.11 : 0.16) + spread * 0.6 + flock * 2;
        const radius = config.birds.radius * (flock ? 1.6 : 1) + ((i * 0.377) % 1) * 7;
        const x = config.birds.center[0] + Math.cos(angle) * radius;
        const z = config.birds.center[1] + Math.sin(angle) * radius;
        const y = config.birds.height + flock * 5 + spread * 3 + Math.sin(t * 0.6 + i) * 0.8;
        // Flugrichtung ist die Tangente der Kreisbahn.
        wings(birds, i, x, y, z, flock ? Math.PI - angle : -angle, Math.sin(t * (7 + spread * 3) + i) * 0.55);
      }
      birds.commit();

      for (const { swarm, homes, color } of butterflies) {
        swarm.mesh.setEnabled(!night && homes.length > 0);
        homes.forEach((home, i) => {
          const phase = i * 2.4 + color * 1.7;
          const x = home.x + Math.sin(t * 0.5 + phase) * 1.4 + Math.sin(t * 1.3 + phase * 3) * 0.4;
          const z = home.z + Math.cos(t * 0.4 + phase * 2) * 1.4;
          const y = home.y + 0.3 + Math.sin(t * 3 + phase) * 0.18;
          const yaw = Math.atan2(Math.cos(t * 0.5 + phase), -Math.sin(t * 0.4 + phase * 2));
          wings(swarm, i, x, y, z, yaw, Math.abs(Math.sin(t * 11 + phase)) * 1.2);
        });
        swarm.commit();
      }

      if (!chimney) return;
      smokeMaterial.emissiveColor.copyFrom(smokeColor);
      for (let k = 0; k < puffs; k++) {
        const age = (t * 0.16 + k / puffs) % 1;
        const size = (0.85 + age * 1.5) * (1 - Math.max(0, age - 0.7) / 0.3);
        smoke.place(k, chimney.x + age * age * 1.8 + Math.sin(t + k * 2) * 0.08, chimney.y + age * 2.6, chimney.z + age * age * 0.8, k, 0, size);
      }
      smoke.commit();
    },
  };
}
