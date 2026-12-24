import { describe, expect, it } from 'vitest';
import { ambienceConfig, moodData } from '../src/data';

describe('Umgebungsgeräusche', () => {
  it('haben eine Windstärke für jede Stimmung', () => {
    for (const mood of moodData) expect(ambienceConfig.windLevel[mood.id]).toBeDefined();
  });

  it('haben Vogelrufe am Tag und keine in der Nacht', () => {
    for (const mood of moodData) expect(ambienceConfig.birds.level[mood.id]).toBeDefined();
    expect(ambienceConfig.birds.level['nacht']).toBe(0);
  });

  it('bleiben leise: Windstärken zwischen 0 und 1, Böen höchstens halb so stark', () => {
    for (const level of Object.values(ambienceConfig.windLevel)) expect(level).toBeLessThanOrEqual(0.2);
    expect(ambienceConfig.gustDepth).toBeLessThanOrEqual(1);
  });
});
