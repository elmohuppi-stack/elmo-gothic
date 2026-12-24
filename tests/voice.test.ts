import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dialogueData, placeData } from '../src/data/story';
import { voiceLines } from '../src/data/voiceLines';
import voices from '../src/data/voices.json';

const lines = voiceLines(dialogueData, placeData.npcs);
const folder = 'public/assets/audio/dialog';

describe('Vertonung', () => {
  it('hat für jeden Sprecher eine Stimme', () => {
    for (const line of lines) expect(Object.keys(voices)).toContain(line.speaker);
  });

  it('hat für jeden Satz eine Datei und keine übrigen', () => {
    for (const line of lines) expect(existsSync(`${folder}/${line.key}.mp3`), `„${line.text}“ fehlt: npm run vertonen`).toBe(true);
    expect(readdirSync(folder).filter((file) => file.endsWith('.mp3'))).toHaveLength(lines.length);
  });
});
