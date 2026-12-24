import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { natureConfig } from '../src/data';

/** Materialnamen aus dem JSON-Teil einer GLB-Datei. */
function materialNames(path: string): string[] {
  const file = readFileSync(path);
  const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as { materials: { name: string }[] };
  return json.materials.map((material) => material.name);
}

describe('Belebte Natur', () => {
  it('bewegt nur Materialien, die es in der Welt gibt', () => {
    const names = materialNames('public/assets/world/ausschnitt_v1.glb');
    for (const name of Object.keys(natureConfig.sway)) expect(names).toContain(name);
  });
});
