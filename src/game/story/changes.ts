/** Was sich zwischen zwei Ständen getan hat, für die Meldungen am Rand. */
import { itemCount, type StoryState } from './state';

export type StoryChange =
  | { type: 'gained' | 'lost'; item: string; count: number }
  | { type: 'journal' | 'completed'; quest: string };

export function changes(before: StoryState, after: StoryState): StoryChange[] {
  const result: StoryChange[] = [];
  for (const item of new Set([...Object.keys(before.inventory), ...Object.keys(after.inventory)])) {
    const difference = itemCount(after, item) - itemCount(before, item);
    if (difference !== 0) result.push({ type: difference > 0 ? 'gained' : 'lost', item, count: Math.abs(difference) });
  }
  for (const [quest, progress] of Object.entries(after.quests)) {
    const earlier = before.quests[quest];
    if (earlier?.state === progress.state && earlier.step === progress.step) continue;
    result.push({ type: progress.state === 'done' ? 'completed' : 'journal', quest });
  }
  return result;
}
