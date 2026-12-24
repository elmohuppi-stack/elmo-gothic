import { describe, expect, it } from 'vitest';
import { combatConfig } from '../src/data';
import { createAttackState, registerHit, updateAttack, type AttackKind, type AttackState } from '../src/game/combat/attack';

const config = combatConfig;
const total = (kind: AttackKind) => config[kind].windup + config[kind].active + config[kind].recover;

function run(state: AttackState, seconds: number, dt = 1 / 60) {
  for (let i = 0; i < Math.round(seconds / dt); i++) state = updateAttack(state, null, config, dt);
  return state;
}

const begin = (kind: AttackKind) => updateAttack(createAttackState(), kind, config, 1 / 60);

describe('Angriffsablauf', () => {
  it('wechselt bei leichten Schlägen in Folge zwischen Hieb und Rückhand, nach einer Pause nicht', () => {
    let state = begin('light');
    const seen = [state.backhand];
    for (let i = 0; i < 2; i++) {
      state = run(state, total('light') - 0.1);
      state = run(updateAttack(state, 'light', config, 1 / 60), 0.15);
      seen.push(state.backhand);
    }
    expect(seen).toEqual([false, true, false]);
    expect(updateAttack(run(state, 2), 'light', config, 1 / 60).backhand).toBe(false);
  });

  it('holt aus, trifft, erholt sich und endet', () => {
    let state = begin('light');
    expect(state.phase).toBe('windup');
    state = run(state, config.light.windup);
    expect(state.phase).toBe('active');
    state = run(state, config.light.active);
    expect(state.phase).toBe('recover');
    state = run(state, config.light.recover);
    expect(state.phase).toBe('idle');
  });

  it('dauert bei 60 und 120 Hz gleich lang', () => {
    for (const dt of [1 / 60, 1 / 120]) {
      expect(run(begin('heavy'), total('heavy') - dt, dt).phase).toBe('recover');
      expect(run(begin('heavy'), total('heavy'), dt).phase).toBe('idle');
    }
  });

  it('trifft jedes Ziel je Schlag höchstens einmal und nur im Fenster', () => {
    let state = begin('light');
    expect(registerHit(state, 'wolf', config).damage).toBe(0);
    state = run(state, config.light.windup);
    const first = registerHit(state, 'wolf', config);
    expect(first.damage).toBe(config.light.damage);
    expect(registerHit(first.state, 'wolf', config).damage).toBe(0);
    expect(registerHit(first.state, 'boar', config).damage).toBe(config.light.damage);
    state = run(first.state, config.light.active);
    expect(registerHit(state, 'boar', config).damage).toBe(0);
  });

  it('lässt laufende Schläge nicht abbrechen', () => {
    const state = updateAttack(begin('heavy'), 'light', config, 1 / 60);
    expect(state.kind).toBe('heavy');
    expect(state.phase).toBe('windup');
  });

  it('merkt sich einen knapp zu frühen Wunsch, aber keinen alten', () => {
    const late = run(begin('light'), total('light') - config.bufferTime / 2);
    const chained = run(updateAttack(late, 'heavy', config, 1 / 60), config.bufferTime / 2);
    expect(chained.kind).toBe('heavy');
    expect(chained.hitTargets).toEqual([]);

    const early = updateAttack(begin('light'), 'heavy', config, 1 / 60);
    expect(run(early, total('light')).phase).toBe('idle');
  });
});
