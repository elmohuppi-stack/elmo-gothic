/** Kampfgeräusche ohne Audiodateien: aus Rauschen und Tönen gebaut (Rezept nach elmo-odyssey). */
import type { SoundCue, SoundsConfig } from '../data';

export class CombatSounds {
  private context?: AudioContext;
  private master?: GainNode;
  private noise?: AudioBuffer;
  private enabled = true;
  private volume = 1;

  constructor(private readonly config: SoundsConfig) {}

  setEnabled(on: boolean): void {
    this.enabled = on;
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (this.master) this.master.gain.value = this.config.masterGain * volume;
  }

  /** Muss aus einer Nutzeraktion heraus aufgerufen werden, sonst erlaubt der Browser kein Audio. */
  start(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = this.config.masterGain * this.volume;
    master.connect(context.destination);
    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.context = context;
    this.master = master;
    this.noise = noise;
  }

  play(cue: SoundCue): void {
    const { context, master, noise } = this;
    if (!this.enabled || !context || !master || !noise || context.state !== 'running') return;
    const spec = this.config.cues[cue];
    const bus = context.createGain();
    bus.gain.value = spec.gain;
    bus.connect(master);
    const when = context.currentTime + 0.005;
    for (const layer of spec.layers) {
      const amp = context.createGain();
      amp.gain.setValueAtTime(0.0001, when);
      amp.gain.exponentialRampToValueAtTime(layer.gain, when + layer.attack);
      amp.gain.exponentialRampToValueAtTime(0.0001, when + layer.seconds);
      amp.connect(bus);
      if (layer.kind === 'noise') {
        const source = context.createBufferSource();
        source.buffer = noise;
        const filter = context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = layer.filterHz;
        filter.Q.value = layer.q;
        source.connect(filter).connect(amp);
        source.start(when, Math.random() * 0.1, layer.seconds + 0.05);
      } else {
        const tone = context.createOscillator();
        tone.type = layer.wave;
        tone.frequency.setValueAtTime(layer.fromHz, when);
        tone.frequency.exponentialRampToValueAtTime(layer.toHz, when + layer.seconds);
        tone.connect(amp);
        tone.start(when);
        tone.stop(when + layer.seconds + 0.05);
      }
    }
  }
}
