import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { combatConfig as config, levelData, playerConfig } from '../src/data';
import { buildLevel } from '../src/engine/level';
import { enablePhysics, loadHavok, stepPhysics } from '../src/engine/physics';
import { createSightCheck } from '../src/engine/sight';
import { createFighterState, updateFighter, type FighterInput, type FighterState } from '../src/game/combat/fighter';
import { damage, recover } from '../src/game/combat/health';
import { idlePress, updatePress } from '../src/game/combat/press';
import { inReach } from '../src/game/combat/reach';

const DT = 1 / 60;
const rest: FighterInput = { toggle: false, attackPressed: false, attackDown: false, special: null, blockDown: false, dodge: null, onGround: true };
const step = (state: FighterState, input: Partial<FighterInput> = {}) => updateFighter(state, { ...rest, ...input }, config, DT);
const start = () => createFighterState(config);

describe('Klick und Halten', () => {
  it('ein Klick zwischen zwei Schritten geht nicht verloren', () => {
    expect(updatePress(idlePress, true, false, 0.25, DT).request).toBe('light');
  });

  it('langes Halten löst genau einen schweren Angriff aus', () => {
    let state = idlePress;
    const requests: string[] = [];
    for (let i = 0; i < 60; i++) {
      const result = updatePress(state, i === 0, true, 0.25, DT);
      state = result.state;
      if (result.request) requests.push(result.request);
    }
    expect(requests).toEqual(['heavy']);
    expect(updatePress(state, false, false, 0.25, DT).request).toBeNull();
  });
});

describe('Kämpfer', () => {
  const click = { attackPressed: true };

  it('zieht die Waffe beim Schlagen von selbst und schlägt nur vom Boden', () => {
    expect(step(start(), click)).toMatchObject({ drawn: true, attack: { phase: 'windup' } });
    expect(step(start()).drawn).toBe(false);
    const drawn = step(start(), { toggle: true });
    expect(step(drawn, { ...click, onGround: false }).attack.phase).toBe('idle');
    expect(step(drawn, click).attack.phase).toBe('windup');
  });

  it('steckt die Waffe nicht mitten im Schlag weg', () => {
    const swinging = step(step(start(), { toggle: true }), click);
    expect(step(swinging, { toggle: true }).drawn).toBe(true);
  });
});

describe('Reichweite', () => {
  const feet = { x: 0, y: 0, z: 0 };
  const at = (x: number, z: number, y = 0) => ({ position: { x, y, z }, radius: 0.45, height: 1.7 });

  it('trifft vorn, nicht hinten, seitlich oder zu weit', () => {
    expect(inReach(feet, 0, at(0, -1.5), 1.4, 60)).toBe(true);
    expect(inReach(feet, 0, at(0, 1.5), 1.4, 60)).toBe(false);
    expect(inReach(feet, 0, at(1.5, 0), 1.4, 60)).toBe(false);
    expect(inReach(feet, 0, at(0, -2), 1.4, 60)).toBe(false);
    expect(inReach(feet, Math.PI / 2, at(-1.5, 0), 1.4, 60)).toBe(true);
    expect(inReach(feet, 0, at(0, -1.5, 3), 1.4, 60)).toBe(false);
  });
});

describe('Testziel', () => {
  it('geht zu Boden und steht wieder voll auf', () => {
    let health = damage({ hp: 10, down: 0 }, 25, 3);
    expect(health).toEqual({ hp: 0, down: 3 });
    expect(damage(health, 25, 3)).toBe(health);
    health = recover(health, 100, 3.1);
    expect(health).toEqual({ hp: 100, down: 0 });
  });
});

describe('Sicht', () => {
  it('eine Wand verhindert den Treffer, ein Ziel selbst nicht', async () => {
    const path = createRequire(import.meta.url).resolve('@babylonjs/havok/lib/esm/HavokPhysics.wasm');
    const havok = await loadHavok({ wasmBinary: new Uint8Array(readFileSync(path)).buffer });
    const scene = new Scene(new NullEngine());
    scene.useRightHandedSystem = true;
    enablePhysics(scene, havok, playerConfig.gravity);
    buildLevel(scene, levelData);
    stepPhysics(scene, DT);
    const clear = createSightCheck(scene);
    // wall_test steht bei z = -10 und ist 0,6 m dick.
    expect(clear(new Vector3(-4, 1.2, -9.4), new Vector3(-4, 0.85, -10.8))).toBe(false);
    const dummy = levelData.dummies[0]!;
    const [x, , z] = dummy.position;
    expect(clear(new Vector3(x, 1.2, z + 1.5), new Vector3(x, 0.85, z))).toBe(true);
  });
});
