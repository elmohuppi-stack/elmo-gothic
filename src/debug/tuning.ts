/** Werteregler (Taste T): welche Werte sich im Spiel verstellen lassen. */
import type { animationConfig, CameraConfig, PlayerConfig } from '../data';
import { TuningPanel } from './TuningPanel';

export function createTuning(root: HTMLElement, player: PlayerConfig, camera: CameraConfig, animation: typeof animationConfig): TuningPanel {
  return new TuningPanel(root, [
    {
      title: 'player',
      target: player,
      ranges: {
        walkSpeed: [0.5, 3, 0.1],
        runSpeed: [2, 7, 0.1],
        sprintSpeed: [4, 10, 0.1],
        acceleration: [5, 80, 1],
        airAcceleration: [0, 30, 1],
        turnSpeed: [3, 30, 0.5],
        jumpHeight: [0.4, 2, 0.05],
        gravity: [8, 40, 0.5],
        coyoteTime: [0, 0.3, 0.01],
        jumpBufferTime: [0, 0.3, 0.01],
      },
    },
    {
      title: 'camera',
      target: camera,
      ranges: {
        distance: [2, 8, 0.1],
        targetHeight: [0.8, 2.2, 0.05],
        sensitivity: [0.0005, 0.006, 0.0001],
        gamepadSpeed: [1, 5, 0.1],
        keyTurnSpeed: [0.5, 5, 0.1],
      },
    },
    {
      title: 'animation',
      target: animation,
      ranges: {
        walkCycle: [0.7, 1.4, 0.02],
        runCycle: [0.5, 1, 0.02],
        sprintCycle: [0.4, 1, 0.02],
        fadeTime: [0.05, 0.5, 0.01],
      },
    },
  ]);
}
