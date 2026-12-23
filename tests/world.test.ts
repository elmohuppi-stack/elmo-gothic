import { describe, expect, it } from 'vitest';
import { ausschnittWorld, testBlockWorld } from '../src/data';
import { worldSchema } from '../src/data/worldSchema';

describe('Weltdaten aus Blender', () => {
  it('enthalten den Startmarker und die Marker des Testhauses', () => {
    const ids = testBlockWorld.markers.map((marker) => marker.id);
    expect(ids).toContain('marker_spawn_test_01');
    expect(ids).toContain('marker_haus_tuer_01');
  });

  it('haben für jeden Kollisionsquader eine positive Größe', () => {
    for (const box of testBlockWorld.collision) {
      for (const side of box.size) expect(side).toBeGreaterThan(0);
    }
  });

  it('lehnen doppelte IDs ab', () => {
    const duplicate = {
      markers: [{ id: 'marker_a', position: [0, 0, 0] }],
      collision: [{ id: 'marker_a', position: [0, 0, 0], size: [1, 1, 1] }],
    };
    expect(worldSchema.safeParse(duplicate).success).toBe(false);
  });

  it('lehnen ungültige IDs ab', () => {
    const invalid = { markers: [{ id: 'Marker Eins', position: [0, 0, 0] }], collision: [] };
    expect(worldSchema.safeParse(invalid).success).toBe(false);
  });
});

describe('Ausschnitt v1', () => {
  it('hat einen Startmarker vor der Tür und die Türmarke', () => {
    const ids = ausschnittWorld.markers.map((marker) => marker.id);
    expect(ids).toContain('marker_spawn_01');
    expect(ids).toContain('marker_haus_tuer_01');
  });

  it('hat Kollision für Haus, Bäume und Felsen', () => {
    const ids = ausschnittWorld.collision.map((box) => box.id);
    expect(ids.some((id) => id.startsWith('haus_wand'))).toBe(true);
    expect(ids.filter((id) => id.startsWith('baum_')).length).toBeGreaterThan(0);
    expect(ids.filter((id) => id.startsWith('fels_')).length).toBeGreaterThan(0);
  });
});
