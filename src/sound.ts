/** Verbindet die Tonquellen mit der Wahl im Menü: Ton an/aus und die Regler. */
import { ambienceConfig, soundsConfig } from './data';
import { Ambience } from './engine/ambience';
import { CombatSounds } from './engine/combatSounds';
import type { Overlay } from './ui/overlay';
import { readSound, readVolumes, saveSound, saveVolumes } from './ui/soundSetting';

export function createSound(overlay: Overlay): { ambience: Ambience; sounds: CombatSounds } {
  const ambience = new Ambience(ambienceConfig);
  const sounds = new CombatSounds(soundsConfig);
  let on = readSound();
  const volumes = readVolumes();
  const apply = () => {
    ambience.setEnabled(on);
    ambience.setVolumes(volumes.wind, volumes.birds);
    sounds.setEnabled(on);
    sounds.setVolume(volumes.effects);
  };
  apply();
  overlay.setSound(on);
  overlay.setVolumes(volumes);
  overlay.onToggleSound(() => {
    on = !on;
    saveSound(on);
    apply();
    overlay.setSound(on);
  });
  overlay.onVolume((channel, value) => {
    volumes[channel] = value;
    saveVolumes(volumes);
    apply();
  });
  return { ambience, sounds };
}
