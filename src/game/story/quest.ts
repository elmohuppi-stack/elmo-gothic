/** Schritte weiterschalten, Belohnungen vergeben, Tagebuch ableiten. */
import type { Quest } from '../../data/storySchema';
import { addItem, meets, type StoryState } from './state';

export function firstStepOf(quests: readonly Quest[]): (id: string) => string {
  return (id) => {
    const step = quests.find((quest) => quest.id === id)?.steps[0];
    if (!step) throw new Error(`Unbekannte Quest: ${id}`);
    return step.id;
  };
}

/** Schaltet alle laufenden Quests so weit, wie ihre Bedingungen schon erfüllt sind. */
export function advanceQuests(state: StoryState, quests: readonly Quest[]): StoryState {
  let next = state;
  for (const quest of quests) {
    let progress = next.quests[quest.id];
    while (progress?.state === 'active') {
      const index = quest.steps.findIndex((step) => step.id === progress?.step);
      const step = quest.steps[index];
      if (!step || !meets(next, step.completeWhen)) break;
      const following = quest.steps[index + 1];
      progress = following ? { state: 'active', step: following.id } : { state: 'done', step: step.id };
      next = { ...next, quests: { ...next.quests, [quest.id]: progress } };
      if (following) continue;
      for (const reward of quest.rewards.items) next = addItem(next, reward.item, reward.count);
      next = { ...next, xp: next.xp + quest.rewards.xp };
    }
  }
  return next;
}

export interface JournalEntry {
  quest: string;
  title: string;
  done: boolean;
  /** Einträge in der Reihenfolge des Erlebens */
  lines: string[];
}

export function journal(state: StoryState, quests: readonly Quest[]): JournalEntry[] {
  return quests.flatMap((quest) => {
    const progress = state.quests[quest.id];
    if (!progress) return [];
    const reached = quest.steps.findIndex((step) => step.id === progress.step) + 1;
    const lines = quest.steps.slice(0, reached).map((step) => step.journal);
    const done = progress.state === 'done';
    return [{ quest: quest.id, title: quest.title, done, lines: done ? [...lines, quest.done] : lines }];
  });
}
