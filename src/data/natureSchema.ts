import { z } from 'zod';

const color = z.string().regex(/^#[0-9a-f]{6}$/i);

/** Belebung der Landschaft ohne Spielwirkung. */
export const natureSchema = z.object({
  /** Ausschlag je Material der Welt, in Metern je Meter Höhe über dem Fuß der Pflanze. */
  sway: z.record(z.string(), z.number().min(0).max(0.3)),
  birds: z.object({
    count: z.number().int().min(0).max(60),
    center: z.tuple([z.number(), z.number()]),
    radius: z.number().positive(),
    height: z.number().positive(),
  }),
  butterflies: z.object({ count: z.number().int().min(0).max(60), colors: z.array(color).min(1) }),
  smokePuffs: z.number().int().min(0).max(40),
});

export type NatureConfig = z.infer<typeof natureSchema>;
