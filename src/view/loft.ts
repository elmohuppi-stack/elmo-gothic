import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';

/** Ein Querschnitt: Mitte und halbe Breite, halbe Höhe (quer zur Achse), in m. */
export interface Ring {
  at: readonly [x: number, y: number, z: number];
  size: readonly [across: number, along: number];
}

const SIDES = 10;

/**
 * Spannt eine Haut über Querschnitte. `axis` 'z' für liegende Teile (Rumpf, Kopf), 'y' für stehende (Beine).
 * Die Ecken werden nach der Höhe ihrer Normalen gefärbt: oben `back`, unten `belly`.
 */
export function loft(name: string, rings: readonly Ring[], axis: 'y' | 'z', back: Color4, belly: Color4, scene: Scene): Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const { at, size } of rings) {
    for (let i = 0; i < SIDES; i++) {
      const angle = (i / SIDES) * Math.PI * 2;
      const across = Math.cos(angle) * size[0];
      const along = Math.sin(angle) * size[1];
      positions.push(at[0] + across, at[1] + (axis === 'z' ? along : 0), at[2] + (axis === 'y' ? along : 0));
    }
  }
  const first = rings[0]!.at;
  const last = rings[rings.length - 1]!.at;
  positions.push(...first, ...last);
  const startCap = rings.length * SIDES;
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < SIDES; i++) {
      const a = ring * SIDES + i;
      const b = ring * SIDES + ((i + 1) % SIDES);
      indices.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
    }
  }
  const end = (rings.length - 1) * SIDES;
  for (let i = 0; i < SIDES; i++) {
    const next = (i + 1) % SIDES;
    indices.push(startCap, next, i, startCap + 1, end + i, end + next);
  }
  // Umlaufsinn nach außen: das Volumen der Haut muss positiv sein.
  if (volume(positions, indices) < 0) for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1]!, indices[i]!];

  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  // ComputeNormals folgt dem linkshändigen Umlaufsinn, hier zeigt die Rechnung nach außen.
  if (outward(positions, normals, rings, axis) < 0) for (let i = 0; i < normals.length; i++) normals[i] = -normals[i]!;
  const colors: number[] = [];
  for (let i = 0; i < normals.length; i += 3) {
    const share = Math.min(Math.max(normals[i + 1]! * 0.8 + 0.5, 0), 1);
    const color = Color4.Lerp(belly, back, share);
    colors.push(color.r, color.g, color.b, 1);
  }
  const data = new VertexData();
  Object.assign(data, { positions, indices, normals, colors });
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  return mesh;
}

function volume(p: number[], indices: number[]): number {
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i]! * 3, indices[i + 1]! * 3, indices[i + 2]! * 3];
    sum +=
      p[a]! * (p[b + 1]! * p[c + 2]! - p[b + 2]! * p[c + 1]!) -
      p[a + 1]! * (p[b]! * p[c + 2]! - p[b + 2]! * p[c]!) +
      p[a + 2]! * (p[b]! * p[c + 1]! - p[b + 1]! * p[c]!);
  }
  return sum;
}

/** Summe über alle Ringecken: Normale gegen die Richtung von der Ringmitte nach außen. */
function outward(positions: number[], normals: number[], rings: readonly Ring[], axis: 'y' | 'z'): number {
  let sum = 0;
  rings.forEach(({ at }, ring) => {
    for (let i = 0; i < SIDES; i++) {
      const v = (ring * SIDES + i) * 3;
      sum += (positions[v]! - at[0]) * normals[v]!;
      const other = axis === 'z' ? 1 : 2;
      sum += (positions[v + other]! - at[other]) * normals[v + other]!;
    }
  });
  return sum;
}
