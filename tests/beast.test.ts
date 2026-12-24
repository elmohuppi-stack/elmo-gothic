import { describe, expect, it } from 'vitest';
import { beastData as config } from '../src/data';
import { createBeast, hurtBeast, perceive, stunBeast, updateBeast, type BeastState, type Flat } from '../src/game/beast';

const DT = 1 / 60;
const open = () => true;
const home: Flat = { x: 0, z: 0 };
const near: Flat = { x: 0, z: -3 };
const far: Flat = { x: 0, z: -40 };

function tick(state: BeastState, sees: boolean, player: Flat, seconds: number, free = open) {
  let strikes = 0;
  let next = state;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const step = updateBeast(next, sees, player, config, DT, free);
    next = step.state;
    if (step.struck) strikes++;
  }
  return { state: next, strikes };
}

describe('Wahrnehmung', () => {
  const beast = createBeast(home, 0, config);
  const player = (x: number, z: number, y = 0) => ({ x, y, z });
  const clear = () => true;

  it('sieht vorn, nicht hinten', () => {
    expect(perceive(beast, player(0, -5), 0, config, clear)).toBe(true);
    expect(perceive(beast, player(0, 5), 0, config, clear)).toBe(false);
  });

  it('bemerkt den Spieler ganz nah auch von hinten', () => {
    expect(perceive(beast, player(0, 1.5), 0, config, clear)).toBe(true);
  });

  it('wird durch Wände verdeckt', () => {
    expect(perceive(beast, player(0, -5), 0, config, () => false)).toBe(false);
  });

  it('sieht den Spieler weiter, wenn er rennt', () => {
    const distance = config.sight + 2;
    expect(perceive(beast, player(0, -distance), 0, config, clear)).toBe(false);
    expect(perceive(beast, player(0, -distance), config.sight, config, clear)).toBe(true);
  });
});

describe('Ablauf eines Angriffs', () => {
  it('droht, jagt und holt aus, bevor es zuschlägt', () => {
    let state = createBeast(home, 0, config);
    state = tick(state, true, near, DT).state;
    expect(state.phase).toBe('warn');
    state = tick(state, true, near, config.warnTime + DT).state;
    expect(state.phase).toBe('chase');
    state = tick(state, true, { x: 0, z: -1.5 }, DT).state;
    expect(state.phase).toBe('windup');
  });

  it('schlägt genau einmal je Angriff zu und erholt sich dann', () => {
    const start = { ...createBeast(home, 0, config), phase: 'windup' as const };
    const { state, strikes } = tick(start, true, near, config.windup + config.strike + config.recover + 0.2);
    expect(strikes).toBe(1);
    expect(state.phase).toBe('chase');
  });

  it('holt nur aus, wenn der Spieler in Reichweite ist', () => {
    const chasing = { ...createBeast(home, 0, config), phase: 'chase' as const };
    const { state } = tick(chasing, true, { x: 0, z: -4 }, 0.5);
    expect(state.phase).toBe('chase');
    expect(tick(chasing, true, { x: 0, z: -1.5 }, DT).state.phase).toBe('windup');
  });

  it('jagt nicht durch Wände', () => {
    const chasing = { ...createBeast(home, 0, config), phase: 'chase' as const, x: 0, z: 0, facing: 0 };
    const blocked = () => false;
    const { state } = tick(chasing, true, { x: 0, z: -6 }, 1, blocked);
    expect(state.x).toBe(0);
    expect(state.z).toBe(0);
  });
});

describe('Verlieren und Zurückkehren', () => {
  it('verliert den Spieler nach einer Weile ohne Sicht und geht heim', () => {
    const chasing = { ...createBeast(home, 0, config), phase: 'chase' as const, x: 0, z: -8 };
    const lost = tick(chasing, false, far, config.loseTime + DT);
    expect(lost.state.phase).toBe('return');
    const back = tick(lost.state, false, far, 30);
    expect(back.state.phase).toBe('rest');
    expect(Math.hypot(back.state.x, back.state.z)).toBeLessThan(0.3);
  });

  it('bemerkt den Spieler auf dem Heimweg erneut', () => {
    const returning = { ...createBeast(home, 0, config), phase: 'return' as const, x: 0, z: -8 };
    expect(tick(returning, true, near, DT).state.phase).toBe('chase');
  });
});

describe('Schaden', () => {
  it('liegt bei null Lebenspunkten und steht danach am Ursprung wieder auf', () => {
    const { state, killed } = hurtBeast({ ...createBeast(home, 0, config), x: 4, z: 4, hp: 5 }, 10);
    expect(killed).toBe(true);
    expect(state.phase).toBe('down');
    const up = tick(state, false, far, config.downTime + DT).state;
    expect(up.phase).toBe('rest');
    expect(up.hp).toBe(config.hp);
    expect(up.x).toBe(0);
    expect(up.z).toBe(0);
  });

  it('nimmt im Liegen keinen weiteren Schaden', () => {
    const down = { ...createBeast(home, 0, config), phase: 'down' as const, hp: 0 };
    expect(hurtBeast(down, 10).state.hp).toBe(0);
  });
});

describe('Taumeln', () => {
  const windup: BeastState = { ...createBeast(home, 0, config), phase: 'windup', time: config.windup - DT };

  it('bricht den Angriff ab und endet von selbst', () => {
    const stunned = stunBeast(windup, config);
    expect(tick(stunned, true, near, config.stunTime - 0.1)).toMatchObject({ state: { phase: 'stunned' }, strikes: 0 });
    expect(tick(stunned, true, near, config.stunTime + DT).state.phase).toBe('chase');
  });

  it('lässt sich nicht aneinanderreihen', () => {
    const awake: BeastState = { ...tick(stunBeast(windup, config), true, near, config.stunTime + DT).state, phase: 'windup', time: 0 };
    expect(stunBeast(awake, config).phase).toBe('windup');
    expect(stunBeast({ ...awake, steady: 0 }, config).phase).toBe('stunned');
  });

  it('weckt kein liegendes Tier', () => {
    expect(stunBeast({ ...windup, phase: 'down' }, config).phase).toBe('down');
  });
});
