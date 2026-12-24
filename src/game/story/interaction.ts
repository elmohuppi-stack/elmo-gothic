/** Genau ein Ziel: nah genug, vor der Kamera, mit freier Sicht. */
import type { Vec3 } from '../math';
import { angleTo } from '../combat/reach';

export interface Interactable {
  id: string;
  position: Vec3;
}

export function pickTarget<T extends Interactable>(
  targets: readonly T[],
  feet: Vec3,
  lookYaw: number,
  limits: { range: number; halfAngle: number },
  clear: (from: Vec3, to: Vec3) => boolean,
): T | null {
  let best: { target: T; score: number } | null = null;
  for (const target of targets) {
    const distance = Math.hypot(target.position.x - feet.x, target.position.z - feet.z);
    if (distance > limits.range || Math.abs(target.position.y - feet.y) > limits.range) continue;
    // Direkt darauf zählt die Richtung nicht.
    const angle = distance < 0.5 ? 0 : angleTo(feet, lookYaw, target.position);
    if (angle > (limits.halfAngle * Math.PI) / 180) continue;
    if (!clear({ ...feet, y: feet.y + 1.4 }, { ...target.position, y: target.position.y + 0.5 })) continue;
    const score = distance + angle;
    if (!best || score < best.score) best = { target, score };
  }
  return best?.target ?? null;
}
