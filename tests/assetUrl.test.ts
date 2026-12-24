import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assetUrl } from '../src/engine/assetUrl';

describe('Asset-Adressen', () => {
  it('tragen eine Version, die am Browser-Cache vorbeiführt', () => {
    expect(assetUrl('models/character/animations.glb')).toMatch(/assets\/models\/character\/animations\.glb\?v=[0-9a-f]{8}$/);
  });

  it('entstehen nur in assetUrl', () => {
    const direct = readdirSync('src', { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && file !== join('engine', 'assetUrl.ts'))
      .filter((file) => readFileSync(join('src', file), 'utf8').includes('BASE_URL}assets/'));
    expect(direct).toEqual([]);
  });
});
