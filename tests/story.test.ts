import { describe, expect, it } from 'vitest';
import { dialogueData, itemData, placeData, questData } from '../src/data/story';
import type { Condition, Effect } from '../src/data/storySchema';
import { parseSave, serializeSave } from '../src/game/savegame/savegame';
import { choose, startNode, visibleOptions } from '../src/game/story/dialogue';
import { pickTarget } from '../src/game/story/interaction';
import { advanceQuests, journal } from '../src/game/story/quest';
import { audibility } from '../src/game/story/silence';
import { createStoryState, itemCount, pickUp, type StoryState } from '../src/game/story/state';

const foreman = dialogueData[0]!;
const axe = placeData.pickups[0]!;

/** Führt ein Gespräch mit den Antworten, deren Text so beginnt. */
function talk(state: StoryState, ...answers: string[]): StoryState {
  let node: string | null = startNode(foreman, state);
  for (const answer of answers) {
    expect(node).not.toBeNull();
    const options = visibleOptions(foreman, node!, state);
    const index = options.findIndex((option) => option.text.startsWith(answer));
    expect(index, `Antwort „${answer}“ in ${node}`).toBeGreaterThanOrEqual(0);
    const chosen: { state: StoryState; next: string | null } = choose(foreman, node!, index, state, questData)!;
    state = chosen.state;
    node = chosen.next;
  }
  return state;
}

describe('Zwei Nächte fort', () => {
  it('läuft vom Fremden bis zum Platz am Feuer', () => {
    let state = createStoryState();
    expect(startNode(foreman, state)).toBe('stranger');
    state = talk(state, 'Was gibt es', 'Ich sehe nach');
    expect(itemCount(state, 'item_poker')).toBe(1);
    expect(state.quests['quest_missing_burner']).toEqual({ state: 'active', step: 'search' });
    expect(startNode(foreman, state)).toBe('return');
    expect(visibleOptions(foreman, 'return', state).map((option) => option.text)).not.toContain('Seine Axt lag vor der Höhle.');

    state = advanceQuests(pickUp(state, axe), questData);
    expect(state.quests['quest_missing_burner']?.step).toBe('report');
    state = talk(state, 'Seine Axt');
    expect(state.quests['quest_missing_burner']?.state).toBe('done');
    expect(itemCount(state, 'item_burner_axe')).toBe(0);
    expect(itemCount(state, 'item_bread')).toBe(2);
    expect(state.xp).toBe(50);
    expect(startNode(foreman, state)).toBe('after');
    expect(journal(state, questData)[0]?.lines).toHaveLength(3);
  });

  it('geht auch, wenn die Axt schon vor dem Auftrag gefunden wurde', () => {
    let state = pickUp(createStoryState(), axe);
    state = talk(state, 'Was gibt es', 'Ich sehe nach');
    expect(state.quests['quest_missing_burner']?.step).toBe('report');
  });

  it('beginnt nach einer Absage wieder von vorn', () => {
    const state = talk(createStoryState(), 'Was gibt es', 'Such ihn');
    expect(startNode(foreman, state)).toBe('stranger');
    expect(journal(state, questData)).toEqual([]);
  });

  it('hebt denselben Gegenstand nur einmal auf und vergibt die Belohnung einmal', () => {
    const state = pickUp(pickUp(createStoryState(), axe), axe);
    expect(itemCount(state, 'item_burner_axe')).toBe(1);
    const done = talk(talk(state, 'Was gibt es', 'Ich sehe nach'), 'Seine Axt');
    expect(advanceQuests(done, questData)).toEqual(done);
  });
});

describe('Verweise zwischen den Dateien', () => {
  const items = new Set(itemData.map((item) => item.id));
  const quests = new Set(questData.map((quest) => quest.id));
  const check = (entry: Condition | Effect) => {
    if ('item' in entry) expect(items).toContain(entry.item);
    if ('quest' in entry) expect(quests).toContain(entry.quest);
  };

  it('zeigen auf vorhandene Knoten, Gegenstände, Quests und Gespräche', () => {
    for (const dialogue of dialogueData) {
      for (const entry of dialogue.entry) {
        expect(Object.keys(dialogue.nodes)).toContain(entry.node);
        entry.conditions?.forEach(check);
      }
      for (const node of Object.values(dialogue.nodes)) {
        for (const option of node.options) {
          if (option.next) expect(Object.keys(dialogue.nodes)).toContain(option.next);
          option.conditions?.forEach(check);
          option.effects?.forEach(check);
        }
      }
    }
    for (const quest of questData) {
      for (const step of quest.steps) check(step.completeWhen);
      for (const reward of quest.rewards.items) expect(items).toContain(reward.item);
    }
    for (const npc of placeData.npcs) expect(dialogueData.map((dialogue) => dialogue.id)).toContain(npc.dialogue);
    for (const pickup of placeData.pickups) expect(items).toContain(pickup.item);
  });
});

describe('Ansprechen', () => {
  const limits = { range: 2.5, halfAngle: 75 };
  const feet = { x: 0, y: 0, z: 0 };
  const at = (id: string, x: number, z: number) => ({ id, position: { x, y: 0, z } });
  const open = () => true;

  it('nimmt das nächste Ziel in Blickrichtung', () => {
    const targets = [at('seitlich', 1.5, -0.5), at('vorn', 0, -1.8), at('hinten', 0, 1)];
    expect(pickTarget(targets, feet, 0, limits, open)?.id).toBe('vorn');
  });

  it('lässt Fernes, Rückwärtiges und Verdecktes aus', () => {
    expect(pickTarget([at('fern', 0, -4)], feet, 0, limits, open)).toBeNull();
    expect(pickTarget([at('hinten', 0, 1.5)], feet, 0, limits, open)).toBeNull();
    expect(pickTarget([at('vorn', 0, -1.5)], feet, 0, limits, () => false)).toBeNull();
  });
});

describe('Spielstand', () => {
  const save = () => ({
    schemaVersion: 1 as const,
    worldTimeMinutes: 1130,
    player: { position: [12.4, 3.1, -40.2] as [number, number, number], yaw: 1.57, hp: 34 },
    beast: { alive: false },
    story: talk(createStoryState(), 'Was gibt es', 'Ich sehe nach'),
  });

  it('kommt unverändert zurück', () => {
    expect(parseSave(serializeSave(save()))).toEqual(save());
  });

  it('lehnt Beschädigtes und fremde Versionen ab', () => {
    expect(parseSave('{')).toBeNull();
    expect(parseSave(JSON.stringify({ ...save(), schemaVersion: 2 }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...save(), player: {} }))).toBeNull();
  });
});

describe('Stille an der Höhle', () => {
  it('nimmt zum Eingang hin ab und ist dort vollkommen', () => {
    expect(audibility(40, 14, 30)).toBe(1);
    expect(audibility(22, 14, 30)).toBeCloseTo(0.5);
    expect(audibility(5, 14, 30)).toBe(0);
  });
});
