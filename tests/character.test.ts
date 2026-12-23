/** Spielt den Testparcours ohne Browser mit echtem Havok durch. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import type { HavokPhysicsWithBindings } from '@babylonjs/havok';
import { beforeAll, describe, expect, it } from 'vitest';
import { cameraConfig, levelData, playerConfig } from '../src/data';
import type { MoveInput } from '../src/game/movement';
import { CharacterMotor } from '../src/engine/CharacterMotor';
import { ThirdPersonCamera } from '../src/view/ThirdPersonCamera';
import { buildLevel } from '../src/engine/level';
import { enablePhysics, loadHavok, stepPhysics } from '../src/engine/physics';

const DT = 1 / 60;
let havok: HavokPhysicsWithBindings;

beforeAll(async () => {
  const path = createRequire(import.meta.url).resolve('@babylonjs/havok/lib/esm/HavokPhysics.wasm');
  const wasm = readFileSync(path);
  havok = await loadHavok({ wasmBinary: new Uint8Array(wasm).buffer });
});

function setup(x: number, z: number) {
  const scene = new Scene(new NullEngine());
  scene.useRightHandedSystem = true;
  enablePhysics(scene, havok, playerConfig.gravity);
  buildLevel(scene, levelData);
  const motor = new CharacterMotor(scene, playerConfig, new Vector3(x, 0, z), 0);
  const feet = new Vector3();
  let maxHeight = 0;
  let minHeight = 0;
  const run = (seconds: number, input: Partial<MoveInput> = {}) => {
    const full: MoveInput = { forward: 0, right: 0, sprint: false, walk: false, jump: false, cameraYaw: 0, ...input };
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      motor.update({ ...full, jump: full.jump && i === 0 }, DT);
      stepPhysics(scene, DT);
      motor.getFeetToRef(feet);
      maxHeight = Math.max(maxHeight, feet.y);
      minHeight = Math.min(minHeight, feet.y);
    }
    return feet;
  };
  run(0.5);
  maxHeight = feet.y;
  return { scene, run, motor, max: () => maxHeight, min: () => minHeight };
}

describe('Testparcours', () => {
  it('steht ruhig auf dem Boden', () => {
    const { run, motor } = setup(0, 8);
    const feet = run(2);
    expect(Math.abs(feet.y)).toBeLessThan(0.15);
    expect(motor.state.onGround).toBe(true);
    expect(Math.hypot(feet.x, feet.z - 8)).toBeLessThan(0.01);
  });

  it('geht mit der eingestellten Geschwindigkeit', () => {
    const { run } = setup(0, 20);
    run(1, { forward: 1 });
    const start = run(DT, { forward: 1 }).z;
    const end = run(2, { forward: 1 }).z;
    expect((start - end) / 2).toBeCloseTo(playerConfig.runSpeed, 1);
  });

  it('springt etwa so hoch wie eingestellt und landet wieder', () => {
    const { run, max } = setup(0, 8);
    const ground = run(0.1).y;
    const feet = run(1.5, { jump: true });
    expect(max() - ground).toBeGreaterThan(playerConfig.jumpHeight - 0.15);
    expect(max() - ground).toBeLessThan(playerConfig.jumpHeight + 0.15);
    expect(Math.abs(feet.y - ground)).toBeLessThan(0.1);
  });

  it('schwebt nach der Landung nicht', () => {
    const { run } = setup(0, 8);
    run(1.5, { jump: true });
    expect(run(0.5).y).toBeLessThan(0.07);
  });

  it('rutscht im Stand nicht vom Hang', () => {
    const { run } = setup(-18, 1);
    run(0.8, { forward: 1 });
    const start = run(0.5).clone();
    expect(start.y).toBeGreaterThan(0.5);
    expect(Vector3.Distance(run(3), start)).toBeLessThan(0.05);
  });

  it('steigt die Stufen hinauf', () => {
    const { run } = setup(10, 1);
    expect(run(2.4, { forward: 1 }).y).toBeGreaterThan(0.75);
  });

  it('läuft die Stufen ohne Hüpfen und Stocken hinauf', () => {
    for (const pace of [{ walk: true }, {}, { sprint: true }]) {
      const { run, max } = setup(10, 1);
      let previous = run(0.2, { forward: 1, ...pace }).z;
      let stalled = 0;
      for (let i = 0; i < 400 && previous > -5.5; i++) {
        const z = run(DT, { forward: 1, ...pace }).z;
        if (previous - z < 0.005) stalled++;
        previous = z;
      }
      expect(previous).toBeLessThanOrEqual(-5.5);
      // Oberkante 0,8 m: höher heißt, die Figur wurde hochgeschleudert.
      expect(max()).toBeLessThan(1);
      expect(stalled).toBeLessThanOrEqual(2);
    }
  });

  it('kommt die flache und die mittlere Rampe hinauf', () => {
    for (const x of [-12, -18]) {
      const { run, max } = setup(x, 2);
      run(2.5, { forward: 1 });
      expect(max()).toBeGreaterThan(1.8);
    }
  });

  it('kommt die steile Rampe nicht hinauf', () => {
    const { run, max } = setup(-24, 2);
    run(3, { forward: 1, sprint: true });
    expect(max()).toBeLessThan(0.8);
  });

  it('bleibt an der Wand stehen', () => {
    const { run } = setup(-4, -6);
    const feet = run(3, { forward: 1, sprint: true });
    expect(feet.z).toBeGreaterThan(-9.7 + playerConfig.radius - 0.05);
  });

  it('gleitet schräg an der Wand entlang', () => {
    const { run } = setup(-4, -8);
    const before = run(1, { forward: 1, right: 1 }).x;
    expect(run(0.5, { forward: 1, right: 1 }).x).toBeGreaterThan(before + 0.5);
  });

  it('passt durch die Engstelle', () => {
    const { run } = setup(-0.05, -13);
    expect(run(3.5, { forward: 1 }).z).toBeLessThan(-21.5);
  });

  it('kommt nicht auf den hohen Block, aber auf den niedrigen', () => {
    const low = setup(4, -3.5);
    low.run(0.6, { forward: 1, jump: true });
    expect(low.run(0.5).y).toBeGreaterThan(0.6);
    const high = setup(4, -9.5);
    high.run(1.2, { forward: 1, jump: true });
    expect(high.run(0.5).y).toBeLessThan(0.2);
  });

  it('fällt nirgends durch den Boden', () => {
    const { run, min } = setup(0, 8);
    for (let i = 0; i < 24; i++) run(0.7, { forward: 1, sprint: true, jump: true, cameraYaw: i * 2.4 });
    expect(min()).toBeGreaterThan(-0.15);
  });
});

describe('Verfolgerkamera', () => {
  it('hat im Freien den vollen Abstand', () => {
    const { scene, run } = setup(0, 8);
    const camera = new ThirdPersonCamera(scene, cameraConfig, 0);
    camera.update(run(0.1), DT);
    expect(camera.distance).toBeCloseTo(cameraConfig.distance);
  });

  it('rückt vor einer Wand heran und bleibt davor', () => {
    // Die Figur steht nördlich der Testwand, die Kamera läge dahinter.
    const { scene, run } = setup(-4, -11);
    const camera = new ThirdPersonCamera(scene, cameraConfig, 0);
    camera.update(run(0.1), DT);
    expect(camera.distance).toBeLessThan(1);
    expect(camera.camera.position.z).toBeLessThan(-10.3);
  });
});

describe('Testgegner', () => {
  it('hat eine ID und ist fest', () => {
    const { scene, run } = setup(6, 5);
    expect(scene.getMeshByName('enemy_dummy_01')?.metadata).toEqual({ id: 'enemy_dummy_01' });
    expect(run(2, { forward: 1 }).z).toBeGreaterThan(2.7);
  });
});
