/** Der Spielstand im laufenden Spiel: merken, selbst speichern, laden, neu beginnen. */
import type { SaveGame } from './data/saveSchema';
import { readSave, removeSave, writeSave } from './engine/saveStore';
import { parseSave, serializeSave } from './game/savegame/savegame';

export interface SessionHooks {
  snapshot(): SaveGame;
  /** null: von vorn */
  apply(save: SaveGame | null): void;
  /** Jetzt nicht speichern: im Kampf, besiegt oder mitten im Gespräch */
  busy(): boolean;
  notify(text: string): void;
}

export async function createSession(hooks: SessionHooks) {
  let last: SaveGame | null = null;
  /** Etwas Wichtiges ist passiert und noch nicht gespeichert */
  let pending = false;
  let damaged = false;
  try {
    const text = await readSave();
    last = text === null ? null : parseSave(text);
    damaged = text !== null && last === null;
  } catch (error) {
    console.warn('Spielstand nicht lesbar', error);
  }

  /** Läuft nacheinander, damit ein alter Stand keinen neueren überschreibt. */
  let queue = Promise.resolve();
  const enqueue = (task: () => Promise<void>) => {
    queue = queue.then(task).catch((error: unknown) => {
      console.warn('Speichern fehlgeschlagen', error);
      hooks.notify('Speichern nicht möglich');
    });
  };

  function save(message: string): boolean {
    if (hooks.busy()) return false;
    const snapshot = hooks.snapshot();
    last = snapshot;
    pending = false;
    enqueue(async () => {
      await writeSave(serializeSave(snapshot));
      hooks.notify(message);
    });
    return true;
  }

  if (last) hooks.apply(last);

  return {
    get hasSave() {
      return last !== null;
    },
    /** Es gab einen Stand, er ließ sich aber nicht lesen. */
    damaged,
    /** Bei nächster Ruhe selbst speichern. */
    markDirty(): void {
      pending = true;
    },
    /** Je Simulationsschritt. */
    update(): void {
      if (pending) save('Gespeichert');
    },
    save: () => save('Gespeichert'),
    /** Zurück zum letzten Stand, ohne Stand an den Anfang. */
    load(): void {
      pending = false;
      hooks.apply(last);
    },
    newGame(): void {
      last = null;
      pending = false;
      enqueue(removeSave);
      hooks.apply(null);
    },
  };
}
