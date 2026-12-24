import type { AmbienceConfig } from '../data';

/**
 * Umgebungsgeräusche ohne Audiodateien: gefiltertes Rauschen als Wind.
 * Langsame Böen entstehen aus einem Sinus, der die Lautstärke schwanken lässt.
 */
export class Ambience {
  private context?: AudioContext;
  private gain?: GainNode;
  private depth?: GainNode;
  private level = 0;
  private enabled = true;

  constructor(private readonly config: AmbienceConfig) {}

  /** Ausgeschaltet bleibt es still, auch nach dem Start. Die Wahl gilt ab sofort. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    this.apply(true);
  }

  /** Muss aus einer Nutzeraktion heraus aufgerufen werden, sonst erlaubt der Browser kein Audio. */
  start(): void {
    if (!this.enabled) return;
    if (this.context) {
      void this.context.resume();
      return;
    }
    const context = new AudioContext();
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    const noise = context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.config.filterHz;
    const gain = context.createGain();
    gain.gain.value = 0;
    const depth = context.createGain();
    depth.gain.value = 0;
    const gust = context.createOscillator();
    gust.frequency.value = this.config.gustRateHz;

    gust.connect(depth).connect(gain.gain);
    noise.connect(filter).connect(gain).connect(context.destination);
    noise.start();
    gust.start();

    this.context = context;
    this.gain = gain;
    this.depth = depth;
    this.apply(false);
  }

  /** Stellt die Windstärke der Stimmung ein. Ohne Eintrag bleibt es still. */
  setMood(id: string): void {
    this.level = this.config.windLevel[id] ?? 0;
    this.apply(true);
  }

  /** Pausiert das Audio, etwa bei Menü oder verlorener Maussperre. */
  hush(): void {
    void this.context?.suspend();
  }

  play(): void {
    void this.context?.resume();
  }

  private apply(smooth: boolean): void {
    if (!this.context || !this.gain || !this.depth) return;
    const now = this.context.currentTime;
    const timeConstant = smooth ? 2 : 0;
    const level = this.enabled ? this.level : 0;
    this.gain.gain.setTargetAtTime(level, now, timeConstant || 0.001);
    this.depth.gain.setTargetAtTime(level * this.config.gustDepth, now, timeConstant || 0.001);
  }
}
