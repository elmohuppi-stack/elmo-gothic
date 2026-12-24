/** Die Kampfhaltung folgt dem Kampfzustand: Clip, Zeitpunkt und Anteile je Körperteil. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { combatConfig as rules, combatPoseConfig as clips } from '../src/data';
import { ATTACK_KINDS, type AttackKind } from '../src/game/combat/attack';
import { createFighterState, receiveHit, updateFighter, type FighterInput, type FighterState } from '../src/game/combat/fighter';
import { ACTIONS, clipShare, COMBAT_CLIPS, createCombatPose, motionShare, updateCombatPose, type BodyPart, type CombatPose } from '../src/game/combat/pose';
import { headingOf } from '../src/game/animation';

const DT = 1 / 60;
const PARTS: BodyPart[] = ['legs', 'torso', 'swordArm'];
const input: FighterInput = { toggle: false, attackPressed: false, attackDown: false, special: null, blockDown: false, dodge: null, onGround: true };
const armed: FighterState = { ...createFighterState(rules), drawn: true };
const swing = (kind: AttackKind, phase: 'windup' | 'active' | 'recover', share: number): FighterState => ({
  ...armed,
  attack: { phase, kind, time: rules[kind][phase] * share, backhand: false, hitTargets: [], buffered: null },
});
const step = (pose: CombatPose, state: FighterState, facing = 0) => updateCombatPose(pose, state, facing, rules, clips, DT);
const hold = (state: FighterState, steps = 60) => {
  let pose = createCombatPose();
  for (let i = 0; i < steps; i++) pose = step(pose, state);
  return pose;
};

describe('Kampfhaltung', () => {
  it('zeigt ohne Waffe die normale Bewegung', () => {
    const pose = hold(createFighterState(rules));
    for (const part of PARTS) expect(motionShare(pose, part, 0)).toBe(1);
  });

  it('bewegt beim Schlag den ganzen Körper, auch aus dem Lauf', () => {
    for (const kind of ATTACK_KINDS) {
      const pose = hold(swing(kind, 'active', 0.5));
      for (const part of PARTS) {
        expect(clipShare(pose, kind, part, 1)).toBeCloseTo(1);
        expect(motionShare(pose, part, 1)).toBeCloseTo(0);
      }
    }
  });

  it('legt das Trefferfenster genau auf den Hieb im Clip', () => {
    for (const kind of ATTACK_KINDS) {
      expect(step(createCombatPose(), swing(kind, 'windup', 1)).times[kind]).toBeCloseTo(clips[kind].hit);
      expect(step(createCombatPose(), swing(kind, 'active', 0)).times[kind]).toBeCloseTo(clips[kind].hit);
      expect(step(createCombatPose(), swing(kind, 'active', 1)).times[kind]).toBeCloseTo(clips[kind].follow);
      expect(step(createCombatPose(), swing(kind, 'recover', 1)).times[kind]).toBeCloseTo(clips[kind].end);
    }
  });

  it('führt im Gehen nur den Schwertarm, die Beine laufen normal', () => {
    const pose = hold(armed);
    expect(clipShare(pose, 'ready', 'legs', 0)).toBeCloseTo(1);
    expect(clipShare(pose, 'carry', 'swordArm', 1)).toBeCloseTo(1);
    expect(motionShare(pose, 'legs', 1)).toBeCloseTo(1);
    const block = hold({ ...armed, blocking: true });
    expect(clipShare(block, 'block', 'torso', 1)).toBeCloseTo(1);
    expect(motionShare(block, 'legs', 1)).toBeCloseTo(1);
  });

  it('teilt jedes Körperteil in jedem Übergang vollständig auf', () => {
    let pose = createCombatPose();
    const states = [armed, swing('light', 'windup', 0.3), swing('heavy', 'active', 0.2), { ...armed, blocking: true }, createFighterState(rules)];
    for (const state of states) {
      for (let i = 0; i < 4; i++) {
        pose = step(pose, state);
        for (const action of ACTIONS) expect(pose.weights[action]).toBeGreaterThanOrEqual(0);
        for (const part of PARTS) {
          for (const moving of [0, 0.4, 1]) {
            const sum = COMBAT_CLIPS.reduce((total, clip) => total + clipShare(pose, clip, part, moving), motionShare(pose, part, moving));
            expect(sum).toBeCloseTo(1);
          }
        }
      }
    }
  });

  it('ruckt beim abgewehrten Treffer und beruhigt sich wieder', () => {
    const hit = receiveHit({ ...armed, blocking: true, blockTime: 1 }, 10, { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: 0 }, 0, rules);
    expect(hit.result).toBe('blocked');
    let state = updateFighter(hit.state, { ...input, blockDown: true }, rules, DT);
    expect(step(createCombatPose(), state).times.block).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) state = updateFighter(state, { ...input, blockDown: true }, rules, DT);
    expect(step(createCombatPose(), state).times.block).toBe(0);
  });

  it('fällt bei einer Niederlage und bleibt liegen', () => {
    const down = (fallen: number) => step(createCombatPose(), { ...armed, hp: 0, fallen }).times.down;
    expect(down(0)).toBe(0);
    expect(down(clips.fallTime / 2)).toBeCloseTo(clips.downClip / 2);
    expect(down(60)).toBeCloseTo(clips.downClip);
  });

  it('neigt sich beim Ausweichen in die Richtung des Sprungs', () => {
    const dodge = (x: number, z: number, facing: number) =>
      step(createCombatPose(), { ...armed, dodge: { time: rules.dodge.time / 2, direction: { x, z } } }, facing);
    // Blickrichtung 0 ist -Z, rechts ist +X.
    expect(dodge(0, -1, 0).lean.forward).toBeGreaterThan(0.1);
    expect(dodge(1, 0, 0).lean.right).toBeGreaterThan(0.1);
    expect(dodge(-1, 0, Math.PI / 2).lean.forward).toBeGreaterThan(0.1);
    expect(dodge(1, 0, 0).lift).toBeCloseTo(clips.dodgeLift);
  });

  it('zeigt den Folgeschlag als Rückhand, mit dem Hieb im Trefferfenster', () => {
    const second = swing('light', 'active', 0);
    const pose = step(createCombatPose(), { ...second, attack: { ...second.attack, backhand: true } });
    expect(pose.times.backhand).toBeCloseTo(clips.backhand.hit);
    expect(pose.weights.light).toBe(0);
  });

  it('dreht sich beim Wirbel einmal ganz herum und danach ohne Sprung weiter', () => {
    expect(step(createCombatPose(), swing('spin', 'windup', 0)).turn).toBeCloseTo(0);
    const end = step(createCombatPose(), swing('spin', 'recover', 1));
    expect(end.turn).toBeCloseTo(Math.PI * 2);
    expect(step(end, armed).turn).toBeCloseTo(0);
  });

  it('misst die Gehrichtung gegen den Blick', () => {
    expect(headingOf({ x: 0, z: -2 }, 0)).toBeCloseTo(0);
    expect(headingOf({ x: -2, z: 0 }, 0)).toBeCloseTo(Math.PI / 2);
    expect(Math.abs(headingOf({ x: 0, z: 2 }, 0))).toBeCloseTo(Math.PI);
  });
});

describe('Kampfclips', () => {
  const data = readFileSync('public/assets/models/character/animations.glb');
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8')) as {
    animations: { name: string; samplers: { input: number }[] }[];
    accessors: { max?: number[] }[];
  };
  const lengthOf = (name: string) => {
    const clip = gltf.animations.find((animation) => animation.name === name);
    return Math.max(...(clip?.samplers ?? []).map((sampler) => gltf.accessors[sampler.input]?.max?.[0] ?? 0));
  };

  it('sind so lang, wie die Zeiten in animation.json es verlangen', () => {
    expect(lengthOf('Sword_Attack')).toBeGreaterThanOrEqual(clips.light.end);
    expect(lengthOf('Sword_Heavy')).toBeCloseTo(clips.heavy.end);
    expect(lengthOf('Sword_Backhand')).toBeCloseTo(clips.backhand.end);
    expect(lengthOf('Sword_Thrust')).toBeCloseTo(clips.thrust.end);
    expect(lengthOf('Sword_Spin')).toBeCloseTo(clips.spin.end);
    expect(lengthOf('Sword_Counter')).toBeCloseTo(clips.counter.end);
    expect(lengthOf('Sword_Ready')).toBeCloseTo(clips.readyClip);
    expect(lengthOf('Sword_Dodge')).toBeCloseTo(clips.dodgeClip);
    expect(lengthOf('Sword_Block')).toBeCloseTo(rules.blockJolt);
    expect(lengthOf('Hit_Chest')).toBeCloseTo(clips.hurtClip, 1);
    expect(lengthOf('Hit_Head')).toBeCloseTo(clips.brokenClip, 1);
    expect(lengthOf('Death01')).toBeCloseTo(clips.downClip, 1);
  });
});
