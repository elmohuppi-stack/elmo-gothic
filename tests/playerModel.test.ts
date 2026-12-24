/** Prüft die erzeugte Spielfigur: Sie muss zu den Animationen passen und klein bleiben. */
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { appearanceConfig } from '../src/data';

const DIR = 'public/assets/models/character/';

interface Gltf {
  nodes: { name: string }[];
  skins?: { joints: number[] }[];
  animations?: { channels: { target: { node: number } }[] }[];
}

/** Liest den JSON-Block am Anfang einer GLB-Datei. */
function readGlb(file: string): Gltf {
  const data = readFileSync(DIR + file);
  return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8')) as Gltf;
}

describe('Spielfigur', () => {
  const player = readGlb('player.glb');

  it('hat jeden Knochen, den eine Animation bewegt', () => {
    const library = readGlb('animations.glb');
    const targets = (library.animations ?? []).flatMap((animation) =>
      animation.channels.map((channel) => library.nodes[channel.target.node]?.name),
    );
    const names = new Set(player.nodes.map((node) => node.name));
    expect(targets.length).toBeGreaterThan(0);
    expect(targets.filter((name) => !name || !names.has(name))).toEqual([]);
  });

  it('hängt Kopf und Kleidung an ein einziges Skelett', () => {
    expect(player.skins).toHaveLength(1);
  });

  it('enthält jede Frisur und den Bart aus appearance.json', () => {
    const names = new Set(player.nodes.map((node) => node.name));
    const wanted = [...appearanceConfig.hairStyles.map((style) => style.mesh), appearanceConfig.beardMesh];
    expect(wanted.filter((name) => !names.has(name))).toEqual([]);
  });

  it('bleibt unter 3 MB', () => {
    expect(statSync(`${DIR}player.glb`).size).toBeLessThan(3 * 1024 * 1024);
  });
});
