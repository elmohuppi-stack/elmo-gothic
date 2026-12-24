import { z } from 'zod';

/** Spielstand. Gespeichert wird nur Zustand, nie eine Babylon-Instanz oder ein Text (BAU.md §6). */
export const saveSchema = z.strictObject({
  schemaVersion: z.literal(1),
  worldTimeMinutes: z.number().min(0).lt(1440),
  player: z.strictObject({ position: z.tuple([z.number(), z.number(), z.number()]), yaw: z.number(), hp: z.number().positive() }),
  beast: z.strictObject({ alive: z.boolean() }),
  story: z.strictObject({
    flags: z.array(z.string()),
    inventory: z.record(z.string(), z.int().positive()),
    quests: z.record(z.string(), z.strictObject({ state: z.enum(['active', 'done']), step: z.string() })),
    removed: z.array(z.string()),
    xp: z.int().min(0),
  }),
});

export type SaveGame = z.infer<typeof saveSchema>;
