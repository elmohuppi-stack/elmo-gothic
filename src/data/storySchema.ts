import { z } from 'zod';

const id = z.string().regex(/^[a-z][a-z0-9_]*$/, 'Nur Kleinbuchstaben, Ziffern und Unterstrich');
const count = z.int().positive();
const text = z.string().min(1);

/** Bedingungen und Wirkungen sind für Dialoge und Quests dieselben Bausteine (BAU.md §6). */
export const conditionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('hasItem'), item: id }),
  z.strictObject({ type: z.literal('flag'), flag: id }),
  z.strictObject({ type: z.literal('questState'), quest: id, state: z.enum(['inactive', 'active', 'done']) }),
]);

export const effectSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('setFlag'), flag: id }),
  z.strictObject({ type: z.literal('giveItem'), item: id, count }),
  z.strictObject({ type: z.literal('takeItem'), item: id, count }),
  z.strictObject({ type: z.literal('startQuest'), quest: id }),
]);

export const itemsSchema = z.array(z.strictObject({ id, name: text, description: text, weapon: z.boolean().optional() }));

export const questSchema = z.strictObject({
  id,
  title: text,
  steps: z.array(z.strictObject({ id, journal: text, completeWhen: conditionSchema })).min(1),
  /** Tagebucheintrag zum Abschluss */
  done: text,
  rewards: z.strictObject({ xp: z.int().min(0), items: z.array(z.strictObject({ item: id, count })) }),
});

export const dialogueSchema = z.strictObject({
  id,
  /** Der erste Eintrag, dessen Bedingungen gelten, beginnt das Gespräch. */
  entry: z.array(z.strictObject({ node: id, conditions: z.array(conditionSchema).optional() })).min(1),
  nodes: z.record(
    id,
    z.strictObject({
      text,
      options: z.array(
        z.strictObject({
          text,
          conditions: z.array(conditionSchema).optional(),
          effects: z.array(effectSchema).optional(),
          next: id.nullable(),
        }),
      ),
    }),
  ),
});

/** Wo in der Welt jemand steht oder etwas liegt. Orte kommen als Marker aus Blender. */
export const placesSchema = z.strictObject({
  npcs: z.array(z.strictObject({ id, name: text, marker: id, yaw: z.number(), dialogue: id, tint: z.string() })),
  pickups: z.array(z.strictObject({ id, item: id, marker: id })),
  campfire: z.strictObject({ marker: id }),
  /** Stille am Taubstein: ab `outer` wird es leiser, ab `inner` ist es stumm (m). */
  silence: z.strictObject({ marker: id, inner: z.number().positive(), outer: z.number().positive() }),
  interact: z.strictObject({ range: z.number().positive(), halfAngle: z.number().min(1).max(180) }),
});

export type Condition = z.infer<typeof conditionSchema>;
export type Effect = z.infer<typeof effectSchema>;
export type Item = z.infer<typeof itemsSchema>[number];
export type Quest = z.infer<typeof questSchema>;
export type Dialogue = z.infer<typeof dialogueSchema>;
export type Places = z.infer<typeof placesSchema>;
