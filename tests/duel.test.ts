/** Abnahme der Phase 4: Reines Dauerklicken verliert in der Regel, überlegtes Spiel gewinnt in der Regel. */
import { describe, expect, it } from 'vitest';
import { careful, clicker, duel, hammerer, novice, rate, spammer, type Style } from './duel';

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

  it('wer stehen bleibt und in den Lücken zuschlägt, trifft das Tier auch', () => {
    const still = (): Style => {
      let next = 0;
      return ({ time, beast }) => {
        const click = beast === 'recover' && time >= next;
        if (click) next = time + 0.6;
        return { block: beast === 'windup', attack: click ? 'press' : undefined };
      };
    };
    // Wo das Tier die ruhig stehende Figur nie bemerkt, gibt es keinen Kampf und nichts zu prüfen.
    const fights = series(still, [0.25]).filter((result) => result.playerHp < 100 || result.beastHp < 110);
    expect(fights.length).toBeGreaterThan(0);
    expect(fights.every((result) => result.beastHp < 110)).toBe(true);
  });

  it('auch wer den Rhythmus nicht kennt, gewinnt meistens, solange er auf das Warnzeichen blockt', () => {
    // Vorher gewann diese Spielweise keinen von 60 Kämpfen, obwohl die Tests für geübtes Spiel bestanden.
    for (const cameraOff of [0, 0.7, -1.2]) {
      for (const reaction of [0.3, 0.4, 0.5]) {
        const fights = Array.from({ length: 40 }, (_, i) => duel(novice(i + 1), { distance: 2 + (i % 8), beastFacing: Math.PI, reaction, cameraOff }));
        expect(rate(fights, 'player'), `Kamera ${cameraOff}, Reaktion ${reaction} s`).toBeGreaterThanOrEqual(0.7);
      }
    }
  });

  it('nur eine Spezialattacke zu wiederholen verliert', () => {
    for (const special of ['thrust', 'spin'] as const) {
      expect(rate(series(() => spammer(special), [0.25]), 'beast'), special).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('mit Ausweichen ebenso', () => {
    expect(rate(series(() => careful('dodge'), [0.2, 0.3, 0.4]), 'player')).toBeGreaterThanOrEqual(0.9);
  });
});
