/**
 * Welche Sätze vertont werden und wie ihre Datei heißt. Skript (tools/vertonen.mjs, läuft in Node)
 * und Spiel rechnen gleich, daher ohne Importe.
 */

/** Sprecher-ID der Spielfigur; alle anderen sind die IDs der Bewohner aus places.json. */
export const PLAYER_VOICE = 'player';

interface VoicedDialogue {
  id: string;
  nodes: Record<string, { text: string; options: { text: string }[] }>;
}

export interface VoiceLine {
  speaker: string;
  text: string;
  key: string;
}

/** FNV-1a: ändert sich Satz oder Sprecher, entsteht eine neue Datei. */
export function voiceKey(speaker: string, text: string): string {
  let hash = 0x811c9dc5;
  for (const char of `${speaker}\n${text}`) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

export function voiceLines(dialogues: readonly VoicedDialogue[], npcs: readonly { id: string; dialogue: string }[]): VoiceLine[] {
  const lines = new Map<string, VoiceLine>();
  const add = (speaker: string, text: string) => {
    const key = voiceKey(speaker, text);
    lines.set(key, { speaker, text, key });
  };
  for (const npc of npcs) {
    for (const node of Object.values(dialogues.find((dialogue) => dialogue.id === npc.dialogue)?.nodes ?? {})) {
      add(npc.id, node.text);
      for (const option of node.options) add(PLAYER_VOICE, option.text);
    }
  }
  return [...lines.values()];
}
