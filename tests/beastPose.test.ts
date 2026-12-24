/** Die Haltung des Tiers muss den Angriff ankündigen und den Biss auf den Schaden legen. */
import { describe, expect, it } from 'vitest';
import { beastData as rules, feedbackConfig as look } from '../src/data';
import { createBeast, keepGap, type BeastPhase } from '../src/game/beast';
import { createBeastPose, hitBeastPose, recoilOffset, updateBeastPose, type BeastPose } from '../src/game/beastPose';

const DT = 1 / 60;
const beast = createBeast({ x: 0, z: 0 }, 0, rules);
const REACH = rules.attackRange + rules.radius;

/** Spielt eine Phase bis zum Anteil `share` ab. */
function play(phase: BeastPhase, share: number, length: number, distance = REACH, from = createBeastPose()): BeastPose {
  let pose = from;
  for (let time = 0; time <= share * length + 1e-9; time += DT) {
    pose = updateBeastPose(pose, { ...beast, phase, time }, 0, distance, rules, look, DT);
  }
  return pose;
}

describe('Haltung des Tiers', () => {
  it('duckt sich beim Ausholen und weicht zurück, bevor es springt', () => {
    const pose = play('windup', look.beast.leapStart, rules.windup);
    expect(pose.crouch).toBeGreaterThan(0.8);
    expect(pose.forward).toBeLessThan(-0.15);
  });

  it('erreicht die Figur genau dann, wenn der Biss Schaden macht', () => {
    const pose = play('windup', 1, rules.windup);
    expect(pose.forward + look.beast.snout).toBeGreaterThan(REACH - 0.3);
    expect(pose.forward + look.beast.snout).toBeLessThanOrEqual(REACH + 0.01);
    expect(pose.jaw).toBeGreaterThan(0.8);
  });

  it('springt nicht durch eine Figur, die dicht davor steht', () => {
    expect(play('windup', 1, rules.windup, look.beast.snout).forward).toBeLessThanOrEqual(0.01);
  });

  it('schwingt nach einem Treffer in Schlagrichtung und kommt zur Ruhe', () => {
    let pose = hitBeastPose(createBeastPose(), { x: 0, z: -1 }, 1);
    expect(recoilOffset(pose, look.recoil).z).toBeCloseTo(-look.recoil.offset);
    for (let i = 0; i < 60; i++) pose = updateBeastPose(pose, beast, 0, 5, rules, look, DT);
    expect(pose.recoil).toBeNull();
  });

  it('fällt um und steht erst mit dem Aufstehen wieder', () => {
    const lying = play('down', 1, 1);
    expect(lying.fall).toBe(1);
    expect(play('rest', 0, 1, 9, lying).fall).toBe(0);
  });
});

describe('Abstand der Körper', () => {
  it('schiebt das Tier aus der Figur heraus, aber nicht durch Wände', () => {
    const inside = { ...beast, x: 0.5 };
    expect(keepGap(inside, { x: 0, z: 0 }, rules.bodyGap, () => true).x).toBeCloseTo(rules.bodyGap);
    expect(keepGap(inside, { x: 0, z: 0 }, rules.bodyGap, () => false)).toBe(inside);
    expect(keepGap(inside, { x: 9, z: 0 }, rules.bodyGap, () => true)).toBe(inside);
  });
});
