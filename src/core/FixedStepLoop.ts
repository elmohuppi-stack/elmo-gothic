/** Zerlegt Bildzeiten in feste Simulationsschritte (BAU.md §4). */
export class FixedStepLoop {
  readonly step: number;
  private readonly maxSteps: number;
  private accumulator = 0;

  constructor(step = 1 / 60, maxSteps = 5) {
    this.step = step;
    this.maxSteps = maxSteps;
  }

  /**
   * @param frameSeconds Dauer des letzten Bildes
   * @param simulate wird pro festem Schritt einmal aufgerufen
   * @returns Anteil des nächsten Schritts (0..1) für die Interpolation
   */
  advance(frameSeconds: number, simulate: (step: number) => void): number {
    // Lange Pausen werden nicht nachgerechnet.
    this.accumulator += Math.min(Math.max(frameSeconds, 0), this.step * this.maxSteps);
    // Toleranz gegen Rundungsfehler, sonst fällt gelegentlich ein Schritt aus.
    while (this.accumulator >= this.step - 1e-9) {
      simulate(this.step);
      this.accumulator -= this.step;
    }
    return Math.max(this.accumulator / this.step, 0);
  }

  reset(): void {
    this.accumulator = 0;
  }
}
