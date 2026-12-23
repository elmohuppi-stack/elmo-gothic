import { describe, expect, it } from 'vitest';
import { playerConfig } from '../src/data';
import { createMovementState, updateMovement, type Ground, type MoveInput } from '../src/game/movement';

const ground: Ground = { state: 'ground', normal: { x: 0, y: 1, z: 0 }, step: false };
const idle: MoveInput = { forward: 0, right: 0, sprint: false, walk: false, jump: false, cameraYaw: 0 };

function run(input: Partial<MoveInput>, steps = 60) {
  let state = createMovementState();
  for (let i = 0; i < steps; i++) state = updateMovement(state, { ...idle, ...input }, ground, playerConfig, 1 / 60);
  return state;
}

describe('updateMovement', () => {
  it('läuft relativ zur Kamera', () => {
    expect(run({ forward: 1 }).velocity.z).toBeCloseTo(-playerConfig.runSpeed);
    expect(run({ right: 1 }).velocity.x).toBeCloseTo(playerConfig.runSpeed);
    expect(run({ forward: 1, cameraYaw: Math.PI / 2 }).velocity.x).toBeCloseTo(-playerConfig.runSpeed);
  });

  it('ist schräg nicht schneller und sprintet schneller', () => {
    const diagonal = run({ forward: 1, right: 1 }).velocity;
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(playerConfig.runSpeed);
    expect(run({ forward: 1, sprint: true }).velocity.z).toBeCloseTo(-playerConfig.sprintSpeed);
  });

  it('springt nur vom Boden', () => {
    const air: Ground = { state: 'air', normal: { x: 0, y: 0, z: 0 }, step: false };
    const fromAir = updateMovement(createMovementState(), { ...idle, jump: true }, air, playerConfig, 1 / 60);
    expect(fromAir.velocity.y).toBeLessThan(0);
    expect(run({ jump: true }, 1).velocity.y).toBeGreaterThan(0);
  });

  it('dreht die Figur in Laufrichtung', () => {
    expect(run({ right: 1 }).facing).toBeCloseTo(-Math.PI / 2);
  });
});

describe('Sprungtoleranz', () => {
  const air: Ground = { state: 'air', normal: { x: 0, y: 0, z: 0 }, step: false };
  const dt = 1 / 60;
  const step = (state: ReturnType<typeof createMovementState>, where: Ground, jump = false) =>
    updateMovement(state, { ...idle, jump }, where, playerConfig, dt);

  it('erlaubt den Sprung kurz nach der Kante, aber nicht später', () => {
    const leave = (steps: number) => {
      let state = step(createMovementState(), ground);
      for (let i = 0; i < steps; i++) state = step(state, air);
      return step(state, air, true);
    };
    expect(leave(3).velocity.y).toBeGreaterThan(0);
    expect(leave(12).velocity.y).toBeLessThan(0);
  });

  it('merkt sich einen zu frühen Sprungdruck bis zur Landung', () => {
    let state = step(createMovementState(), air, true);
    state = step(state, air);
    expect(step(state, ground).velocity.y).toBeGreaterThan(0);
  });

  it('springt nach einem Druck nur einmal', () => {
    let state = step(step(createMovementState(), ground), ground, true);
    for (let i = 0; i < 3; i++) state = step(state, ground);
    expect(state.velocity.y).toBeLessThan(playerConfig.jumpHeight * 6);
    expect(state.jumpBuffer).toBe(0);
  });
});
