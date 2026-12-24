/** Verbindet die Geschichte mit Welt und Oberfläche: Ansprechen, Gespräch, Aufheben, Tagebuch. */
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import type { Scene } from '@babylonjs/core/scene';
import { dialogueData, itemData, placeData, questData } from './data/story';
import { PLAYER_VOICE, voiceKey } from './data/voiceLines';
import { assetUrl } from './engine/assetUrl';
import { COLLISION } from './engine/collision';
import { createSightCheck } from './engine/sight';
import { Speech } from './engine/speech';
import { changes } from './game/story/changes';
import { choose, nodeOf, startNode, visibleOptions } from './game/story/dialogue';
import { pickTarget } from './game/story/interaction';
import { advanceQuests, journal } from './game/story/quest';
import { audibility } from './game/story/silence';
import { createStoryState, pickUp, type StoryState } from './game/story/state';
import { readSound, readVolumes } from './ui/soundSetting';
import { StoryHud, type PanelShown } from './ui/storyHud';
import { createNpcView } from './view/NpcView';
import { createAxeView, createFireView } from './view/propViews';

const NPC_RADIUS = 0.35;

export type Story = Awaited<ReturnType<typeof createStory>>;

export async function createStory(
  scene: Scene,
  markers: Map<string, Vector3>,
  root: HTMLElement,
  playerHeight: number,
  /** Nach jeder Änderung am Stand, für das Speichern */
  onChange: () => void,
) {
  const at = (id: string): Vector3 => {
    const marker = markers.get(id);
    if (!marker) throw new Error(`Marker ${id} fehlt in der Welt`);
    return marker;
  };
  const hud = new StoryHud(root);
  const clear = createSightCheck(scene);
  const speech = new Speech(() => (readSound() ? readVolumes().voice : 0));
  const spoken = (speaker: string, text: string) => assetUrl(`audio/dialog/${voiceKey(speaker, text)}.mp3`);
  const itemName = (id: string) => itemData.find((item) => item.id === id)?.name ?? id;

  const casters: AbstractMesh[] = [];
  const npcs = await Promise.all(
    placeData.npcs.map(async (npc) => {
      const position = at(npc.marker);
      const view = await createNpcView(scene, npc.id, position, npc.yaw, playerHeight, npc.model);
      casters.push(...view.meshes);
      // Fest, aber kein Sichthindernis: eigene Kollisionsgruppe.
      const body = CreateCylinder(`${npc.id}_body`, { height: playerHeight, diameter: NPC_RADIUS * 2 }, scene);
      body.position.copyFrom(position).y += playerHeight / 2;
      body.isVisible = false;
      const aggregate = new PhysicsAggregate(body, PhysicsShapeType.CYLINDER, { mass: 0 }, scene);
      aggregate.shape.filterMembershipMask = COLLISION.actor;
      return { ...npc, position, view };
    }),
  );
  const pickups = placeData.pickups.map((pickup) => {
    const position = at(pickup.marker);
    return { ...pickup, position, view: createAxeView(scene, pickup.id, position) };
  });
  const fire = createFireView(scene, at(placeData.campfire.marker));

  const silence = at(placeData.silence.marker);
  let hushed = false;

  let state: StoryState = createStoryState();
  let talk: { npc: (typeof npcs)[number]; node: string } | null = null;
  let open: 'journal' | 'inventory' | null = null;
  let target: { id: string; position: Vector3; label: string; act: () => void } | null = null;

  const dialogueOf = (id: string) => {
    const dialogue = dialogueData.find((candidate) => candidate.id === id);
    if (!dialogue) throw new Error(`Gespräch ${id} fehlt`);
    return dialogue;
  };

  function panel(): PanelShown | null {
    if (open === 'journal') {
      return {
        title: 'Tagebuch',
        empty: 'Noch nichts aufgeschrieben.',
        sections: journal(state, questData).map((entry) => ({ heading: entry.done ? `${entry.title} (erledigt)` : entry.title, lines: entry.lines })),
      };
    }
    if (open === 'inventory') {
      const owned = itemData.filter((item) => (state.inventory[item.id] ?? 0) > 0);
      return {
        title: 'Inventar',
        empty: 'Du besitzt nichts als die Kleider am Leib.',
        sections: owned.map((item) => {
          const count = state.inventory[item.id] ?? 0;
          return { heading: count > 1 ? `${item.name} × ${count}` : item.name, lines: [item.description] };
        }),
      };
    }
    return null;
  }

  function refresh(): void {
    pickups.forEach((pickup) => pickup.view.setVisible(!state.removed.includes(pickup.id)));
    hud.showPanel(panel());
  }

  function set(next: StoryState): void {
    const before = state;
    state = next;
    for (const change of changes(before, state)) {
      if ('quest' in change) {
        const title = questData.find((quest) => quest.id === change.quest)?.title ?? change.quest;
        hud.notify(change.type === 'completed' ? `Abgeschlossen: ${title}` : 'Neuer Tagebucheintrag (J)');
      } else if (change.type === 'gained') hud.notify(`Erhalten: ${itemName(change.item)}${change.count > 1 ? ` × ${change.count}` : ''}`);
      else hud.notify(`Abgegeben: ${itemName(change.item)}`);
    }
    refresh();
    if (before !== state) onChange();
  }

  /** Was der Bewohner an der aktuellen Stelle sagt. */
  function answer(): string[] {
    if (!talk) return [];
    return [spoken(talk.npc.id, nodeOf(dialogueOf(talk.npc.dialogue), talk.node).text)];
  }

  function showTalk(): void {
    if (!talk) return hud.showDialogue(null);
    const dialogue = dialogueOf(talk.npc.dialogue);
    hud.showDialogue({
      name: talk.npc.name,
      text: nodeOf(dialogue, talk.node).text,
      options: visibleOptions(dialogue, talk.node, state).map((option) => option.text),
    });
  }

  function select(index: number): void {
    if (!talk) return;
    const dialogue = dialogueOf(talk.npc.dialogue);
    // Ein Knoten ohne Antworten hat nur „Weiter“.
    if (visibleOptions(dialogue, talk.node, state).length === 0) {
      if (index === 0) {
        talk = null;
        speech.stop();
      }
      return showTalk();
    }
    const said = visibleOptions(dialogue, talk.node, state)[index]?.text;
    const chosen = choose(dialogue, talk.node, index, state, questData);
    if (!chosen || !said) return;
    talk = chosen.next ? { npc: talk.npc, node: chosen.next } : null;
    set(chosen.state);
    showTalk();
    // Erst die eigene Antwort, dann die Erwiderung.
    speech.say([spoken(PLAYER_VOICE, said), ...answer()]);
  }
  hud.onChoice = select;
  refresh();

  return {
    casters,
    get state() {
      return state;
    },
    get talking() {
      return talk !== null;
    },
    /** Darf gekämpft werden? */
    armed(): boolean {
      return itemData.some((item) => item.weapon && (state.inventory[item.id] ?? 0) > 0);
    },
    select,
    notify: (text: string) => hud.notify(text),
    /** Taste E: Gespräch weiterführen oder das Ziel nutzen. */
    interact(): void {
      if (talk) {
        if (visibleOptions(dialogueOf(talk.npc.dialogue), talk.node, state).length === 0) select(0);
        return;
      }
      target?.act();
    },
    toggle(which: 'journal' | 'inventory'): void {
      open = open === which ? null : which;
      refresh();
    },
    /** Je Bild: Ziel suchen, Feuer und Bewohner bewegen. Liefert, wie viel noch zu hören ist. */
    update(feet: Vector3, lookYaw: number, playing: boolean, dt: number): number {
      const audible = audibility(Math.hypot(feet.x - silence.x, feet.z - silence.z), placeData.silence.inner, placeData.silence.outer);
      hud.setVisible(playing);
      speech.setPaused(!playing);
      if (!playing) return audible;
      // Auch ohne Ton zu merken: Die Stille wird einmal je Annäherung gesagt.
      if (audible === 0 && !hushed) hud.notify('Die Vögel sind verstummt.');
      if (audible === 0) hushed = true;
      else if (audible > 0.8) hushed = false;
      fire.update(dt);
      for (const npc of npcs) npc.view.face(talk?.npc.id === npc.id ? feet : null, dt);
      const targets = [
        ...npcs.map((npc) => ({
          id: npc.id,
          position: npc.position,
          label: `Mit ${npc.name} sprechen`,
          act: () => {
            talk = { npc, node: startNode(dialogueOf(npc.dialogue), state) };
            open = null;
            refresh();
            showTalk();
            speech.say(answer());
          },
        })),
        ...pickups
          .filter((pickup) => !state.removed.includes(pickup.id))
          .map((pickup) => ({
            id: pickup.id,
            position: pickup.position,
            label: `${itemName(pickup.item)} aufheben`,
            act: () => set(advanceQuests(pickUp(state, pickup), questData)),
          })),
      ];
      target = talk ? null : pickTarget(targets, feet, lookYaw, placeData.interact, (a, b) => clear(new Vector3(a.x, a.y, a.z), new Vector3(b.x, b.y, b.z)));
      hud.setPrompt(target ? `E  ${target.label}` : '');
      return audible;
    },
    /** Neuer Versuch oder geladener Stand: ohne Meldungen. */
    load(saved: StoryState): void {
      state = saved;
      speech.stop();
      talk = null;
      open = null;
      target = null;
      hud.clearNotices();
      hud.setPrompt('');
      showTalk();
      refresh();
    },
  };
}
