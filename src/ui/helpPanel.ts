import type { ControlGroups } from '../data/schema';
import { renderControls } from './controls';

/** Schild „H Tastenhilfe“ oben rechts, H klappt die Liste auf. Das Spiel läuft dabei weiter. */
export class HelpPanel {
  private readonly root: HTMLElement;
  private readonly list: HTMLElement;

  constructor(root: HTMLElement, groups: ControlGroups) {
    this.root = root;
    const label = document.createElement('p');
    label.textContent = 'H  Tastenhilfe';
    this.list = renderControls(groups);
    this.list.hidden = true;
    root.replaceChildren(label, this.list);
    this.setAvailable(false);
  }

  /** Nur während des Spiels sichtbar; im Menü steht die Übersicht dort. */
  setAvailable(available: boolean): void {
    this.root.hidden = !available;
  }

  toggle(): void {
    this.list.hidden = !this.list.hidden;
  }
}
