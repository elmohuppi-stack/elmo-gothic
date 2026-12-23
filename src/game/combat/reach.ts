import type { Vec3 } from '../math';

/** Ziel als stehender Zylinder; `position` ist der Fußpunkt. */
export interface HitTarget {
  position: Vec3;
  radius: number;
  height: number;
}

/**
 * Liegt das Ziel vor dem Angreifer? `facing` zählt wie in der Bewegung (0 = -Z, positiv = links),
 * `reach` reicht von der Mitte des Angreifers bis an den Rand des Ziels.
 */
export function inReach(feet: Vec3, facing: number, target: HitTarget, reach: number, halfAngleDegrees: number): boolean {
  // Kein Treffer auf Ziele weit über oder unter der Figur.
  if (target.position.y > feet.y + 2 || target.position.y + target.height < feet.y) return false;
  const dx = target.position.x - feet.x;
  const dz = target.position.z - feet.z;
  const distance = Math.hypot(dx, dz);
  if (distance - target.radius > reach) return false;
  if (distance <= target.radius) return true;
  const off = Math.atan2(-dx, -dz) - facing;
  const angle = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
  // Der Rand des Ziels zählt, nicht nur seine Mitte.
  return angle - Math.asin(target.radius / distance) <= (halfAngleDegrees * Math.PI) / 180;
}
