/** Kurzer, abklingender Ruck der Kamera bei Treffern. Der Zufall wirkt nur auf das Bild. */
export class CameraShake {
  private amplitude = 0;
  private left = 0;
  private readonly time: number;
  private readonly random: () => number;

  constructor(time: number, random: () => number = Math.random) {
    this.time = time;
    this.random = random;
  }

  private get strength(): number {
    return this.amplitude * (this.left / this.time);
  }

  /** Ein schwächerer Ruck ersetzt keinen stärkeren, der noch läuft. */
  trigger(amplitude: number): void {
    if (this.strength > amplitude) return;
    this.amplitude = amplitude;
    this.left = this.time;
  }

  /** Versatz in m, rechts und oben im Bild. */
  next(dt: number): { x: number; y: number } {
    this.left = Math.max(this.left - dt, 0);
    if (this.left === 0) return { x: 0, y: 0 };
    return { x: (this.random() * 2 - 1) * this.strength, y: (this.random() * 2 - 1) * this.strength };
  }
}
