/** Die Tonwahl im Menü bleibt über Neuladen erhalten. Ohne Eintrag ist der Ton an. */
const SOUND_KEY = 'elmo-gothic.ton.v1';

export function readSound(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'aus';
  } catch {
    return true;
  }
}

export function saveSound(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'an' : 'aus');
  } catch {
    // Kein Speicher (privates Fenster): die Wahl gilt nur für diese Sitzung.
  }
}

export type Channel = 'voice' | 'effects' | 'birds' | 'wind';
export type Volumes = Record<Channel, number>;

/** Reihenfolge und Beschriftung der Regler im Menü. */
export const CHANNELS: readonly [Channel, string][] = [
  ['voice', 'Stimmen'],
  ['effects', 'Kampf'],
  ['birds', 'Vögel'],
  ['wind', 'Wind'],
];

/** Anteile von 0 bis 1. Der Wind ist ab Werk aus: Er störte beim Spielen. */
const DEFAULT_VOLUMES: Volumes = { voice: 1, effects: 1, birds: 1, wind: 0 };
const VOLUMES_KEY = 'elmo-gothic.lautstaerke.v1';

export function readVolumes(): Volumes {
  const volumes = { ...DEFAULT_VOLUMES };
  try {
    const saved = JSON.parse(localStorage.getItem(VOLUMES_KEY) ?? '{}') as Record<string, unknown>;
    for (const [channel] of CHANNELS) {
      const value = saved[channel];
      if (typeof value === 'number') volumes[channel] = Math.min(Math.max(value, 0), 1);
    }
  } catch {
    // Kein Speicher oder unlesbarer Eintrag: Werkseinstellung.
  }
  return volumes;
}

export function saveVolumes(volumes: Volumes): void {
  try {
    localStorage.setItem(VOLUMES_KEY, JSON.stringify(volumes));
  } catch {
    // wie bei saveSound
  }
}
