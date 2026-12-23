import { z } from 'zod';

const vec3 = z.tuple([z.number(), z.number(), z.number()]);
const positive = z.number().positive();
const id = z.string().regex(/^[a-z][a-z0-9_]*$/, 'Nur Kleinbuchstaben, Ziffern und Unterstrich');

/**
 * Ausgabe von tools/blender/export_world.py: Marker und Kollisionsquader.
 * Die sichtbaren Meshes stehen in der GLB-Datei daneben.
 */
export const worldSchema = z
  .strictObject({
    markers: z.array(z.strictObject({ id, position: vec3 })),
    collision: z.array(z.strictObject({ id, position: vec3, size: z.tuple([positive, positive, positive]) })),
  })
  .superRefine((world, ctx) => {
    const seen = new Set<string>();
    const ids = [...world.markers.map((m) => m.id), ...world.collision.map((c) => c.id)];
    for (const entry of ids) {
      if (seen.has(entry)) ctx.addIssue({ code: 'custom', message: `Doppelte ID: ${entry}`, path: [] });
      seen.add(entry);
    }
  });

export type WorldData = z.infer<typeof worldSchema>;
