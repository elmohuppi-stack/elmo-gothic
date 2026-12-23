import { describe, expect, it } from 'vitest';
import { animationConfig, playerConfig } from '../src/data';
import { CLIPS, createAnimationState, playbackRatio, updateAnimation, type Motion } from '../src/game/animation';
import { mapPad } from '../src/input/gamepad';

const still: Motion = { speed: 0, verticalSpeed: 0, onGround: true };

function play(sequence: [Partial<Motion>, number][]) {
  let state = createAnimationState();
  for (const [motion, seconds] of sequence) {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      state = updateAnimation(state, { ...still, ...motion }, playerConfig, animationConfig, 1 / 60);
      const sum = CLIPS.reduce((total, clip) => total + state.weights[clip], 0);
      expect(sum).toBeCloseTo(1);
    }
  }
  return state;
}

describe('Animationswahl', () => {
  it('folgt dem Tempo', () => {
    expect(play([[{}, 1]]).clip).toBe('idle');
    expect(play([[{ speed: playerConfig.walkSpeed }, 1]]).clip).toBe('walk');
    expect(play([[{ speed: playerConfig.runSpeed }, 1]]).clip).toBe('run');
    expect(play([[{ speed: playerConfig.sprintSpeed }, 1]]).clip).toBe('sprint');
  });

  it('überblendet weich', () => {
    const state = play([[{}, 1], [{ speed: playerConfig.runSpeed }, 0.09]]);
    expect(state.weights.run).toBeGreaterThan(0.3);
    expect(state.weights.run).toBeLessThan(0.7);
  });

  it('zeigt Sprung und Landung', () => {
    const jump: Partial<Motion> = { onGround: false, verticalSpeed: 6 };
    expect(play([[jump, 0.1]]).clip).toBe('air');
    expect(play([[jump, 0.6], [{}, 0.1]]).clip).toBe('land');
    expect(play([[jump, 0.6], [{}, 1]]).clip).toBe('idle');
    expect(play([[jump, 0.6], [{ speed: playerConfig.runSpeed }, 0.1]]).clip).toBe('run');
  });

  it('bleibt bei kurzem Abheben an Stufen beim Laufen', () => {
    const running = { speed: playerConfig.runSpeed };
    expect(play([[running, 0.5], [{ ...running, onGround: false }, 0.1]]).clip).toBe('run');
    expect(play([[running, 0.5], [{ ...running, onGround: false }, 0.4]]).clip).toBe('air');
  });

  it('passt das Abspieltempo an und begrenzt es', () => {
    expect(playbackRatio('run', animationConfig.runClipSpeed, animationConfig)).toBe(1);
    expect(playbackRatio('walk', 100, animationConfig)).toBe(1.5);
    expect(playbackRatio('idle', 0, animationConfig)).toBe(1);
  });
});

describe('Gamepad', () => {
  const none: boolean[] = [];

  it('ignoriert leichtes Zittern', () => {
    const pad = mapPad([0.1, -0.1, 0.05, 0], none);
    expect([pad.forward, pad.right, pad.lookX]).toEqual([0, 0, 0]);
  });

  it('liefert volle und halbe Ausschläge', () => {
    expect(mapPad([0, -1, 0, 0], none).forward).toBeCloseTo(1);
    const half = mapPad([0.59, 0, 0, 0], none).right;
    expect(half).toBeGreaterThan(0.4);
    expect(half).toBeLessThan(0.6);
  });
});
