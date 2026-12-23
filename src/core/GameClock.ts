/** Spieluhr: Spielminuten seit Mitternacht. Läuft mit fester Rate, unabhängig von der Bildrate (BAU.md §4). */

export const MINUTES_PER_DAY = 24 * 60;

export interface ScheduleEntry {
  /** Ab dieser Spielminute gilt der Eintrag, bis der nächste beginnt. */
  from: number;
  mood: string;
}

export class GameClock {
  private minutes: number;

  constructor(
    startMinutes: number,
    private readonly minutesPerSecond: number,
  ) {
    this.minutes = wrap(startMinutes);
  }

  /** Aktuelle Spielminute, 0 bis unter 1440. */
  get current(): number {
    return this.minutes;
  }

  /** Rechnet die verstrichene Echtzeit in Spielzeit um. Negative Werte werden ignoriert. */
  advance(seconds: number): void {
    this.minutes = wrap(this.minutes + Math.max(seconds, 0) * this.minutesPerSecond);
  }

  set(minutes: number): void {
    this.minutes = wrap(minutes);
  }

  /** „HH:MM“, zur Anzeige. */
  format(): string {
    const whole = Math.floor(this.minutes);
    return `${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`;
  }
}

/** Ordnet einer Uhrzeit den Eintrag zu, der zuletzt begonnen hat. Vor dem ersten Eintrag gilt der letzte (über Mitternacht). */
export function entryAt(minutes: number, schedule: readonly ScheduleEntry[]): ScheduleEntry | undefined {
  let found = schedule[schedule.length - 1];
  for (const entry of schedule) {
    if (entry.from <= minutes) found = entry;
  }
  return found;
}

/** Liest „HH:MM“ oder eine Minutenzahl. Ungültiges ergibt undefined. */
export function parseClockTime(text: string): number | undefined {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (match) {
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    return hours < 24 && minutes < 60 ? hours * 60 + minutes : undefined;
  }
  return /^\d+$/.test(text) ? wrap(Number(text)) : undefined;
}

function wrap(minutes: number): number {
  return ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}
