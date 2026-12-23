import type { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';

/**
 * Kann eine Kugel in die Schattenkarte fallen? Die Karte ist ein Quadrat um die Lichtachse.
 * Geprüft wird gegen den Kreis um dieses Quadrat, so ist die Drehung der Karte egal.
 * `direction` muss normiert sein.
 */
export function reachesShadowMap(
  center: Vector3,
  radius: number,
  origin: Vector3,
  direction: Vector3,
  halfExtent: number,
): boolean {
  const x = center.x - origin.x;
  const y = center.y - origin.y;
  const z = center.z - origin.z;
  const along = x * direction.x + y * direction.y + z * direction.z;
  const reach = halfExtent * Math.SQRT2 + radius;
  return x * x + y * y + z * z - along * along <= reach * reach;
}

/**
 * Babylon zeichnet sonst alle Schattenwerfer in die Karte, auch die weit außerhalb. Das kostet
 * Dreiecke, ohne einen Schatten zu ändern.
 */
export function cullShadowCasters(shadows: ShadowGenerator, origin: Vector3, direction: Vector3, halfExtent: number): void {
  const map = shadows.getShadowMap();
  if (!map) return;
  const visible: AbstractMesh[] = [];
  map.getCustomRenderList = (_layer, casters, count) => {
    visible.length = 0;
    for (let i = 0; i < count; i++) {
      const mesh = casters?.[i];
      if (!mesh) continue;
      const sphere = mesh.getBoundingInfo().boundingSphere;
      if (reachesShadowMap(sphere.centerWorld, sphere.radiusWorld, origin, direction, halfExtent)) visible.push(mesh);
    }
    return visible;
  };
}
