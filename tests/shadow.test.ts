import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { describe, expect, it } from 'vitest';
import { reachesShadowMap } from '../src/view/shadowCasters';

describe('Schattenwerfer', () => {
  const origin = new Vector3(0, 30, 0);
  const down = new Vector3(0, -1, 0);

  it('behält, was unter der Karte liegt, auch in den Ecken', () => {
    expect(reachesShadowMap(new Vector3(20, 0, 20), 0, origin, down, 20)).toBe(true);
  });

  it('verwirft, was seitlich weit außerhalb liegt', () => {
    expect(reachesShadowMap(new Vector3(40, 0, 0), 2, origin, down, 20)).toBe(false);
  });

  it('rechnet die Größe des Objekts mit', () => {
    expect(reachesShadowMap(new Vector3(32, 0, 0), 5, origin, down, 20)).toBe(true);
  });

  it('misst bei schrägem Licht gegen die Lichtachse', () => {
    const slanted = new Vector3(1, -1, 0).normalize();
    // Auf der Achse, 30 m seitlich vom Ursprung.
    expect(reachesShadowMap(new Vector3(30, 0, 0), 0, origin, slanted, 1)).toBe(true);
    expect(reachesShadowMap(new Vector3(-30, 0, 0), 0, origin, slanted, 20)).toBe(false);
  });
});
