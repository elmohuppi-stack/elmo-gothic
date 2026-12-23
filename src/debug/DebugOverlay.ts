import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import type { Scene } from '@babylonjs/core/scene';

const REFRESH_SECONDS = 0.25;

export class DebugOverlay {
  private readonly element: HTMLElement;
  private readonly engine: AbstractEngine;
  private readonly scene: Scene;
  private readonly instrumentation: SceneInstrumentation;
  private elapsed = 0;

  constructor(element: HTMLElement, scene: Scene) {
    this.element = element;
    this.scene = scene;
    this.engine = scene.getEngine();
    this.instrumentation = new SceneInstrumentation(scene);
  }

  toggle(): void {
    this.element.hidden = !this.element.hidden;
  }

  update(dt: number, lines: () => string[]): void {
    this.elapsed += dt;
    if (this.element.hidden || this.elapsed < REFRESH_SECONDS) return;
    this.elapsed = 0;
    this.element.textContent = [
      `FPS            ${this.engine.getFps().toFixed(0)}`,
      `Draw Calls     ${this.instrumentation.drawCallsCounter.current} (mit Schatten)`,
      `Dreiecke       ${Math.round(this.scene.getActiveIndices() / 3)} (Hauptansicht)`,
      `Auflösung      ${this.engine.getRenderWidth()} × ${this.engine.getRenderHeight()}`,
      ...lines(),
      'F3 oder ^ blendet aus',
    ].join('\n');
  }
}
