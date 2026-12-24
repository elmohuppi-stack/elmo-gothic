/** Der speicherbare Stand der Geschichte: Flaggen, Gegenstände, Quests, Entferntes. Nur IDs, keine Texte. */
import type { Condition, Effect } from '../../data/storySchema';

export interface QuestProgress {
  state: 'active' | 'done';
  /** ID des laufenden Schritts, bei „done“ der letzte */
  step: string;
}

export interface StoryState {
  flags: string[];
  inventory: Record<string, number>;
  quests: Record<string, QuestProgress>;
  /** aufgehobene Gegenstände in der Welt */
  removed: string[];
  xp: number;
}

export function createStoryState(): StoryState {
  return { flags: [], inventory: {}, quests: {}, removed: [], xp: 0 };
}

export function itemCount(state: StoryState, item: string): number {
  return state.inventory[item] ?? 0;
}

export function meets(state: StoryState, condition: Condition): boolean {
  switch (condition.type) {
    case 'hasItem':
      return itemCount(state, condition.item) > 0;
    case 'flag':
      return state.flags.includes(condition.flag);
    case 'questState':
      return (state.quests[condition.quest]?.state ?? 'inactive') === condition.state;
  }
}

export function meetsAll(state: StoryState, conditions: readonly Condition[] = []): boolean {
  return conditions.every((condition) => meets(state, condition));
}

export function addItem(state: StoryState, item: string, amount: number): StoryState {
  const next = Math.max(itemCount(state, item) + amount, 0);
  const inventory = { ...state.inventory, [item]: next };
  if (next === 0) delete inventory[item];
  return { ...state, inventory };
}

/** `firstStep` liefert den Anfang einer Quest; eine laufende oder erledigte beginnt nicht neu. */
export function applyEffect(state: StoryState, effect: Effect, firstStep: (quest: string) => string): StoryState {
  switch (effect.type) {
    case 'setFlag':
      return state.flags.includes(effect.flag) ? state : { ...state, flags: [...state.flags, effect.flag] };
    case 'giveItem':
      return addItem(state, effect.item, effect.count);
    case 'takeItem':
      return addItem(state, effect.item, -effect.count);
    case 'startQuest':
      if (state.quests[effect.quest]) return state;
      return { ...state, quests: { ...state.quests, [effect.quest]: { state: 'active', step: firstStep(effect.quest) } } };
  }
}

/** Hebt einen Gegenstand aus der Welt auf, nur einmal. */
export function pickUp(state: StoryState, pickup: { id: string; item: string }): StoryState {
  if (state.removed.includes(pickup.id)) return state;
  return addItem({ ...state, removed: [...state.removed, pickup.id] }, pickup.item, 1);
}
