/** Weiches Zielen: Beim Ausholen dreht sich die Figur zum nahen Gegner statt nur in Kamerarichtung. */
import type { Vec3 } from '../math';
import { angleTo } from './reach';

/** `range` zählt von Mitte zu Mitte, `cone` ist der halbe Winkel um die Kamerarichtung in Grad (0 = aus). */
export function aimYaw(feet: Vec3, cameraYaw: number, target: Vec3 | null, range: number, cone: number): number {
  if (!target || Math.hypot(target.x - feet.x, target.z - feet.z) > range) return cameraYaw;
  if (angleTo(feet, cameraYaw, target) > (cone * Math.PI) / 180) return cameraYaw;
  return Math.atan2(feet.x - target.x, feet.z - target.z);
}
