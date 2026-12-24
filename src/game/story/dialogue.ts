/** Gespräche: Einstieg nach Stand, sichtbare Antworten, Wirkung einer Wahl. */
import type { Dialogue, Quest } from '../../data/storySchema';
import { advanceQuests, firstStepOf } from './quest';
import { applyEffect, meetsAll, type StoryState } from './state';

export function startNode(dialogue: Dialogue, state: StoryState): string {
  const entry = dialogue.entry.find((candidate) => meetsAll(state, candidate.conditions));
  if (!entry) throw new Error(`Gespräch ohne Einstieg: ${dialogue.id}`);
  return entry.node;
}

export function nodeOf(dialogue: Dialogue, id: string) {
  const node = dialogue.nodes[id];
  if (!node) throw new Error(`Gespräch ${dialogue.id} ohne Knoten ${id}`);
  return node;
}

export function visibleOptions(dialogue: Dialogue, id: string, state: StoryState) {
  return nodeOf(dialogue, id).options.filter((option) => meetsAll(state, option.conditions));
}

/** Wählt die n-te sichtbare Antwort. `next` ist null, wenn das Gespräch damit endet. */
export function choose(
  dialogue: Dialogue,
  id: string,
  index: number,
  state: StoryState,
  quests: readonly Quest[],
): { state: StoryState; next: string | null } | null {
  const option = visibleOptions(dialogue, id, state)[index];
  if (!option) return null;
  const first = firstStepOf(quests);
  const after = (option.effects ?? []).reduce((current, effect) => applyEffect(current, effect, first), state);
  return { state: advanceQuests(after, quests), next: option.next };
}
