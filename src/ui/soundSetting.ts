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
