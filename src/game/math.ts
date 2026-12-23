export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Bewegt `current` höchstens um `maxDelta` in der Ebene auf das Ziel zu. */
export function approach2d(
  current: { x: number; z: number },
  target: { x: number; z: number },
  maxDelta: number,
): { x: number; z: number } {
  const dx = target.x - current.x;
  const dz = target.z - current.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= maxDelta) return { x: target.x, z: target.z };
  const factor = maxDelta / distance;
  return { x: current.x + dx * factor, z: current.z + dz * factor };
}

/** Dreht einen Winkel auf kürzestem Weg um höchstens `maxDelta` zum Ziel. */
export function turnTowards(angle: number, target: number, maxDelta: number): number {
  const difference = Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
  if (Math.abs(difference) <= maxDelta) return target;
  return angle + Math.sign(difference) * maxDelta;
}

/** Nähert einen Wert weich an, unabhängig von der Bildrate. */
export function follow(current: number, target: number, rate: number, dt: number): number {
  return target + (current - target) * Math.exp(-rate * dt);
}
