/** Abnahme der Phase 4: Reines Dauerklicken verliert in der Regel, überlegtes Spiel gewinnt in der Regel. */
import { describe, expect, it } from 'vitest';
import { careful, clicker, duel, hammerer, rate, type Style } from './duel';

/** Viele Ausgangslagen, damit nicht ein einzelner Zeitpunkt entscheidet. */
function series(make: () => Style, reactions: number[]) {
  return reactions.flatMap((reaction) =>
    [2, 4, 6, 9].flatMap((distance) =>
      [Math.PI, Math.PI * 0.6, -Math.PI * 0.75, 0].map((beastFacing) => duel(make(), { distance, beastFacing, reaction })),
    ),
  );
}

describe('Zweikampf mit dem Taubwolf', () => {
  it('Dauerklicken verliert in der Regel, bei jedem Klicktempo', () => {
    for (const interval of [0.05, 0.15, 0.3, 0.5, 0.8, 1.2]) {
      expect(rate(series(() => clicker(interval), [0.25]), 'beast'), `alle ${interval} s`).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('auch mit gehaltener Taste', () => {
    expect(rate(series(hammerer, [0.25]), 'beast')).toBeGreaterThanOrEqual(0.9);
  });

  it('mit Blocken und Zuschlagen in den Lücken gewinnt man', () => {
    expect(rate(series(() => careful('block'), [0.2, 0.3, 0.4]), 'player')).toBeGreaterThanOrEqual(0.9);
  });

  it('mit Ausweichen ebenso', () => {
    expect(rate(series(() => careful('dodge'), [0.2, 0.3, 0.4]), 'player')).toBeGreaterThanOrEqual(0.9);
  });
});
