import type { AmbienceConfig } from '../data';

/**
 * Umgebungsgeräusche ohne Audiodateien: gefiltertes Rauschen als Wind, kurze Töne als Vogelrufe.
 * Langsame Böen entstehen aus einem Sinus, der die Lautstärke schwanken lässt.
 * Am Taubstein wird alles zusammen still.
 */
export class Ambience {
  private context?: AudioContext;
  private gain?: GainNode;
  private depth?: GainNode;
  private level = 0;
  private enabled = true;
  /** Ausgang für alles, was die Stille schluckt */
  private master?: GainNode;
  private audible = 1;
  private mood = '';
  private nextCall = 0;
  private windVolume = 1;
  private birdVolume = 1;

  constructor(private readonly config: AmbienceConfig) {}

  /** Ausgeschaltet bleibt es still, auch nach dem Start. Die Wahl gilt ab sofort. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    this.apply(true);
  }

  /** Anteile von 0 bis 1 aus den Reglern im Menü. */
  setVolumes(wind: number, birds: number): void {
    this.windVolume = wind;
    this.birdVolume = birds;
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
    const master = context.createGain();
    master.gain.value = this.audible;
    master.connect(context.destination);
    noise.connect(filter).connect(gain).connect(master);
    noise.start();
    gust.start();

    this.context = context;
    this.master = master;
    this.gain = gain;
    this.depth = depth;
    this.apply(false);
  }

  /** Stellt die Windstärke der Stimmung ein. Ohne Eintrag bleibt es still. */
  setMood(id: string): void {
    this.mood = id;
    this.level = this.config.windLevel[id] ?? 0;
    this.apply(true);
  }

  /** Je Bild: wie viel zu hören ist (1 alles, 0 nichts), und ob ein Vogel ruft. */
  update(audible: number): void {
    const { context, master } = this;
    if (Math.abs(audible - this.audible) > 0.01 || (audible === 0 && this.audible !== 0)) {
      this.audible = audible;
      if (context && master) master.gain.setTargetAtTime(audible, context.currentTime, 0.6);
    }
    if (!context || !master || context.state !== 'running' || context.currentTime < this.nextCall) return;
    const { level, gap, hz } = this.config.birds;
    this.nextCall = context.currentTime + gap[0] + Math.random() * (gap[1] - gap[0]);
    const volume = this.enabled ? (level[this.mood] ?? 0) * this.birdVolume : 0;
    if (volume > 0 && audible > 0) this.call(context, master, volume, hz[0] + Math.random() * (hz[1] - hz[0]));
  }

  /** Ein Ruf aus zwei bis vier kurzen Silben. */
  private call(context: AudioContext, output: AudioNode, volume: number, pitch: number): void {
    const syllables = 2 + Math.floor(Math.random() * 3);
    const rise = Math.random() < 0.5 ? 1.25 : 0.8;
    for (let i = 0; i < syllables; i++) {
      const start = context.currentTime + i * 0.13;
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.frequency.setValueAtTime(pitch, start);
      tone.frequency.exponentialRampToValueAtTime(pitch * rise, start + 0.08);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.015);
      gain.gain.linearRampToValueAtTime(0, start + 0.09);
      tone.connect(gain).connect(output);
      tone.start(start);
      tone.stop(start + 0.1);
    }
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
    const level = this.enabled ? this.level * this.windVolume : 0;
    this.gain.gain.setTargetAtTime(level, now, timeConstant || 0.001);
    this.depth.gain.setTargetAtTime(level * this.config.gustDepth, now, timeConstant || 0.001);
  }
}
