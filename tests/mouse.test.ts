import { describe, expect, it } from 'vitest';
import { readButtons, type MouseButtons } from '../src/input/mouse';

const none: MouseButtons = { attack: false, block: false };
const LEFT = 1;
const RIGHT = 2;

describe('Maustasten', () => {
  it('erkennt Block bei gehaltener linker Taste und umgekehrt', () => {
    const attacking = readButtons(none, LEFT);
    expect(attacking).toEqual({ state: { attack: true, block: false }, attackPressed: true });
    expect(readButtons(attacking.state, LEFT | RIGHT)).toEqual({ state: { attack: true, block: true }, attackPressed: false });
    expect(readButtons({ attack: false, block: true }, LEFT | RIGHT).attackPressed).toBe(true);
  });

  it('lässt keine Taste hängen, egal welche zuerst losgelassen wird', () => {
    const both = { attack: true, block: true };
    expect(readButtons(both, LEFT).state).toEqual({ attack: true, block: false });
    expect(readButtons(both, RIGHT).state).toEqual({ attack: false, block: true });
    expect(readButtons(both, 0).state).toEqual(none);
  });
});
