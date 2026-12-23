import { describe, expect, it } from 'vitest';
import { clockConfig, moodData } from '../src/data';
import { GameClock, entryAt, parseClockTime } from '../src/core/GameClock';

describe('GameClock', () => {
  it('läuft mit dem Tempo aus den Daten', () => {
    const clock = new GameClock(0, 2);
    clock.advance(30);
    expect(clock.current).toBe(60);
  });

  it('ist bei gleicher Spielzeit unabhängig von der Bildrate', () => {
    const fast = new GameClock(0, 1);
    const slow = new GameClock(0, 1);
    for (let i = 0; i < 600; i++) fast.advance(1 / 60);
    for (let i = 0; i < 150; i++) slow.advance(1 / 15);
    expect(fast.current).toBeCloseTo(slow.current, 6);
  });

  it('läuft über Mitternacht weiter', () => {
    const clock = new GameClock(1430, 1);
    clock.advance(20);
    expect(clock.format()).toBe('00:10');
  });

  it('ignoriert negative Zeitschritte', () => {
    const clock = new GameClock(600, 1);
    clock.advance(-50);
    expect(clock.current).toBe(600);
  });

  it('zeigt HH:MM mit führenden Nullen', () => {
    expect(new GameClock(65, 1).format()).toBe('01:05');
  });
});

describe('parseClockTime', () => {
  it('liest HH:MM und Minutenzahlen', () => {
    expect(parseClockTime('21:30')).toBe(1290);
    expect(parseClockTime('1290')).toBe(1290);
  });

  it('lehnt ungültige Angaben ab', () => {
    expect(parseClockTime('25:00')).toBeUndefined();
    expect(parseClockTime('12:60')).toBeUndefined();
    expect(parseClockTime('mittags')).toBeUndefined();
  });
});

describe('Stimmungsplan', () => {
  const schedule = clockConfig.schedule;

  it('wählt die Stimmung, die zuletzt begonnen hat', () => {
    expect(entryAt(540, schedule)?.mood).toBe('tag');
    expect(entryAt(1000, schedule)?.mood).toBe('tag');
    expect(entryAt(1100, schedule)?.mood).toBe('abend');
  });

  it('gilt vor dem ersten Eintrag die letzte Stimmung', () => {
    expect(entryAt(60, schedule)?.mood).toBe('nacht');
  });

  it('verweist nur auf vorhandene Stimmungen', () => {
    const ids = new Set(moodData.map((mood) => mood.id));
    for (const entry of schedule) expect(ids.has(entry.mood)).toBe(true);
  });
});
