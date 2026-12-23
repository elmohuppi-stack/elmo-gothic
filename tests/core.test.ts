import { describe, expect, it } from 'vitest';
import { FixedStepLoop } from '../src/core/FixedStepLoop';

function stepsFor(hz: number, seconds: number): number {
  const loop = new FixedStepLoop();
  let steps = 0;
  for (let i = 0; i < hz * seconds; i++) loop.advance(1 / hz, () => steps++);
  return steps;
}

describe('FixedStepLoop', () => {
  it('rechnet bei 30, 60, 120 und 144 Hz gleich viele Schritte', () => {
    for (const hz of [30, 60, 120, 144]) expect(stepsFor(hz, 10)).toBe(600);
  });

  it('holt lange Pausen nicht nach', () => {
    let steps = 0;
    new FixedStepLoop().advance(5, () => steps++);
    expect(steps).toBe(5);
  });

  it('liefert den Anteil für die Interpolation', () => {
    expect(new FixedStepLoop().advance(1 / 120, () => undefined)).toBeCloseTo(0.5);
  });
});
