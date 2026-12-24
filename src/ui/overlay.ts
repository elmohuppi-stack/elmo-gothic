import type { ControlGroups } from '../data/schema';
import { renderControls } from './controls';
import { CHANNELS, type Channel, type Volumes } from './soundSetting';

/** Die Spieleübersicht auf games.elmarhepp.de (Hub). */
const HUB_URL = 'https://games.elmarhepp.de/';

/** Weiterer Knopf im Menü; danach geht das Spiel weiter. */
export interface MenuAction {
  label: string;
  /** Vor Verlusten: Der erste Klick zeigt diese Rückfrage, erst der zweite führt aus. */
  confirm?: string;
  disabled?: boolean;
  run: () => void;
}

interface Menu {
  title: string;
  playLabel: string;
  note: string | undefined;
  actions: MenuAction[];
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function button(text: string, onClick: () => void): HTMLButtonElement {
  const node = element('button', text);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

/** Startbild, Pausenmenü und Meldungen über dem Spielbild. */
export class Overlay {
  private readonly root: HTMLElement;
  private readonly groups: ControlGroups;
  private menu: Menu | undefined;
  private controlsOpen = false;
  private play: () => void = () => undefined;
  private toggleSound: () => void = () => undefined;
  private soundOn = true;
  private volumes: Volumes | undefined;
  private changeVolume: (channel: Channel, value: number) => void = () => undefined;

  constructor(root: HTMLElement, groups: ControlGroups) {
    this.root = root;
    this.groups = groups;
    // Ein Klick neben die Karte spielt weiter.
    root.addEventListener('click', (event) => {
      if (event.target === root && this.menu) this.play();
    });
  }

  onPlay(handler: () => void): void {
    this.play = handler;
  }

  /** Der Umschalter im Menü. Der Zustand wird von außen gesetzt und gespeichert. */
  onToggleSound(handler: () => void): void {
    this.toggleSound = handler;
  }

  setSound(on: boolean): void {
    this.soundOn = on;
    this.render();
  }

  /** Die Regler unter dem Umschalter. Die Werte werden von außen gesetzt und gespeichert. */
  onVolume(handler: (channel: Channel, value: number) => void): void {
    this.changeVolume = handler;
  }

  setVolumes(volumes: Volumes): void {
    this.volumes = volumes;
    this.render();
  }

  /** Meldung ohne Bedienung: Laden und Fehler. */
  show(title: string, ...lines: string[]): void {
    this.menu = undefined;
    this.root.replaceChildren(element('h1', title), ...lines.map((line) => element('p', line)));
    this.root.hidden = false;
  }

  showMenu(title: string, playLabel: string, note?: string, actions: MenuAction[] = []): void {
    this.menu = { title, playLabel, note, actions };
    this.controlsOpen = false;
    this.render();
  }

  toggleControls(): void {
    if (!this.menu || this.root.hidden) return;
    this.controlsOpen = !this.controlsOpen;
    this.render();
  }

  /** Esc im Menü: von der Steuerung zurück. */
  back(): void {
    if (this.controlsOpen) this.toggleControls();
  }

  hide(): void {
    this.root.hidden = true;
  }

  private render(): void {
    if (!this.menu) return;
    const { title, playLabel, note, actions } = this.menu;
    const card = element('div');
    card.className = 'card';
    card.append(element('h1', title));
    if (note) card.append(element('p', note));
    if (this.controlsOpen) {
      card.append(button('‹ Zurück', () => this.toggleControls()), renderControls(this.groups));
    } else {
      const playButton = button(playLabel, () => this.play());
      playButton.className = 'primary';
      const hub = element('a', 'Zur Spieleübersicht ↗');
      hub.href = HUB_URL;
      hub.className = 'hub-link';
      const sound = button(this.soundOn ? 'Ton: an' : 'Ton: aus', () => this.toggleSound());
      sound.setAttribute('aria-pressed', String(this.soundOn));
      card.append(playButton);
      for (const action of actions) card.append(this.actionButton(action));
      const voiceNote = element('p', 'Die Stimmen sind KI-erzeugt (Google Gemini).');
      voiceNote.className = 'voice-note';
      card.append(button('Steuerung (H)', () => this.toggleControls()), sound, this.sliders(), voiceNote, hub);
    }
    this.root.replaceChildren(card);
    this.root.hidden = false;
  }

  private sliders(): HTMLElement {
    const box = element('div');
    box.className = 'volumes';
    for (const [channel, label] of CHANNELS) {
      const slider = element('input');
      slider.type = 'range';
      slider.min = '0';
      slider.max = '100';
      slider.step = '10';
      slider.value = String(Math.round((this.volumes?.[channel] ?? 0) * 100));
      slider.disabled = !this.soundOn;
      // Ohne Neuzeichnen, sonst verliert der Regler beim Ziehen den Griff.
      slider.addEventListener('input', () => this.changeVolume(channel, Number(slider.value) / 100));
      const row = element('label');
      row.append(element('span', label), slider);
      box.append(row);
    }
    return box;
  }

  private actionButton(action: MenuAction): HTMLButtonElement {
    let asked = false;
    const node = button(action.label, () => {
      if (action.confirm && !asked) {
        asked = true;
        node.textContent = action.confirm;
        return;
      }
      action.run();
      this.play();
    });
    node.disabled = action.disabled ?? false;
    return node;
  }
}
