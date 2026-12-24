/** Maustasten für Angriff und Block aus `PointerEvent.buttons`. */
export interface MouseButtons {
  attack: boolean;
  block: boolean;
}

/**
 * Nur die erste Taste löst `pointerdown` aus und nur die letzte `pointerup`. Jede weitere Taste dazwischen
 * meldet der Browser als `pointermove`. Deshalb zählt bei allen dreien die Maske und nicht `button`.
 */
export function readButtons(before: MouseButtons, buttons: number): { state: MouseButtons; attackPressed: boolean } {
  const state = { attack: (buttons & 1) !== 0, block: (buttons & 2) !== 0 };
  return { state, attackPressed: state.attack && !before.attack };
}
