import { Matrix } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';

/**
 * Matrix für Thin Instances: Sie wirkt im Koordinatensystem des Quellmeshes, daher
 * M = W_kopie × W_quelle⁻¹ (Babylon schreibt Vektoren als Zeilen).
 */
export function thinMatrixFor(sourceWorld: Matrix, instanceWorld: Matrix): Matrix {
  return instanceWorld.multiply(Matrix.Invert(sourceWorld));
}

/**
 * Fasst Kleinbewuchs (Gras, Kiesel) zu Thin Instances zusammen. Der glTF-Loader legt je Kopie ein
 * InstancedMesh an, das Babylon in jedem Bild einzeln prüft. Bei Tausenden Büscheln kostet das
 * Rechenzeit, Thin Instances nicht. Gibt die verbleibenden Meshes zurück.
 */
export function mergeIntoThinInstances(meshes: AbstractMesh[], prefixes: readonly string[]): AbstractMesh[] {
  const groups = new Map<Mesh, InstancedMesh[]>();
  for (const mesh of meshes) {
    if (!(mesh instanceof InstancedMesh) || !prefixes.some((prefix) => mesh.name.startsWith(prefix))) continue;
    const list = groups.get(mesh.sourceMesh);
    if (list) list.push(mesh);
    else groups.set(mesh.sourceMesh, [mesh]);
  }

  const removed = new Set<AbstractMesh>();
  for (const [source, instances] of groups) {
    const sourceWorld = source.computeWorldMatrix(true).clone();
    const buffer = new Float32Array((instances.length + 1) * 16);
    // Die Quelle steht selbst an einer der Stellen und bekommt die Einheitsmatrix.
    Matrix.Identity().copyToArray(buffer, 0);
    instances.forEach((instance, index) => {
      thinMatrixFor(sourceWorld, instance.computeWorldMatrix(true)).copyToArray(buffer, (index + 1) * 16);
    });
    source.thinInstanceSetBuffer('matrix', buffer, 16, true);
    source.thinInstanceRefreshBoundingInfo(true);
    for (const instance of instances) {
      removed.add(instance);
      instance.dispose();
    }
  }
  return meshes.filter((mesh) => !removed.has(mesh));
}
