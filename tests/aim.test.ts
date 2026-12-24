/** Weiches Zielen: nur nah und nur ungefähr in Blickrichtung. */
import { describe, expect, it } from 'vitest';
import { aimYaw } from '../src/game/combat/aim';

const feet = { x: 0, y: 0, z: 0 };
const at = (x: number, z: number) => ({ x, y: 0, z });

describe('Zielen beim Ausholen', () => {
  it('dreht zum nahen Gegner neben der Kamerarichtung', () => {
    expect(aimYaw(feet, 0, at(-1, -1), 3, 80)).toBeCloseTo(Math.PI / 4);
  });

  it('lässt die Richtung, wenn der Gegner zu weit oder hinten steht oder das Zielen aus ist', () => {
    expect(aimYaw(feet, 0, at(0, -5), 3, 80)).toBe(0);
    expect(aimYaw(feet, 0, at(0, 2), 3, 80)).toBe(0);
    expect(aimYaw(feet, 0, at(-1, -1), 3, 0)).toBe(0);
  });
});
