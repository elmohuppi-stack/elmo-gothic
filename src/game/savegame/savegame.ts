import { saveSchema, type SaveGame } from '../../data/saveSchema';

export function serializeSave(save: SaveGame): string {
  return JSON.stringify(save);
}

/** Null bei beschädigten oder unbekannten Ständen: lieber neu beginnen als halb laden. */
export function parseSave(text: string): SaveGame | null {
  try {
    const result = saveSchema.safeParse(JSON.parse(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
