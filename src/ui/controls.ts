import type { ControlGroups } from '../data/schema';

/** Baut die Tastenübersicht als Liste je Gruppe. */
export function renderControls(groups: ControlGroups): HTMLElement {
  const root = document.createElement('div');
  root.className = 'controls';
  for (const group of groups) {
    const heading = document.createElement('h2');
    heading.textContent = group.title;
    const list = document.createElement('dl');
    for (const entry of group.entries) {
      const keys = document.createElement('dt');
      keys.textContent = entry.keys;
      const action = document.createElement('dd');
      action.textContent = entry.action;
      list.append(keys, action);
    }
    root.append(heading, list);
  }
  return root;
}
