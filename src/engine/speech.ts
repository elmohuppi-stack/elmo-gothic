/** Spielt vertonte Sätze nacheinander ab. Fehlt eine Datei, bleibt der Satz stumm. */
export class Speech {
  private queue: string[] = [];
  private current: HTMLAudioElement | null = null;
  private paused = false;

  /** `volume` liefert 0 bis 1; 0 heißt stumm. */
  constructor(private readonly volume: () => number) {}

  /** Bricht das Laufende ab und spricht die Sätze der Reihe nach. */
  say(urls: string[]): void {
    this.stop();
    if (this.volume() === 0) return;
    this.queue = [...urls];
    this.next();
  }

  stop(): void {
    this.queue = [];
    this.current?.pause();
    this.current = null;
  }

  /** Im Menü hält die Stimme an. Wurde dort der Ton abgeschaltet, bleibt es still. */
  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    if (paused) this.current?.pause();
    else if (this.volume() === 0) this.stop();
    else if (this.current) {
      this.current.volume = this.volume();
      void this.current.play().catch(() => undefined);
    }
  }

  private next(): void {
    const url = this.queue.shift();
    if (!url) {
      this.current = null;
      return;
    }
    const audio = new Audio(url);
    audio.volume = this.volume();
    this.current = audio;
    // Nur der laufende Satz darf den nächsten anstoßen.
    const advance = () => {
      if (this.current === audio) this.next();
    };
    audio.onended = advance;
    audio.onerror = advance;
    if (!this.paused) void audio.play().catch(() => undefined);
  }
}
