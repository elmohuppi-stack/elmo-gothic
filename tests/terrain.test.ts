/** Läuft ohne Browser mit echtem Havok über das Gelände des Ausschnitts. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Ray } from '@babylonjs/core/Culling/ray';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import type { HavokPhysicsWithBindings } from '@babylonjs/havok';
import { beforeAll, describe, expect, it } from 'vitest';
import { ausschnittWorld, beastData, playerConfig } from '../src/data';
import { CharacterMotor } from '../src/engine/CharacterMotor';
import { enablePhysics, loadHavok, stepPhysics } from '../src/engine/physics';
import { thinMatrixFor } from '../src/engine/vegetation';
import { loadWorld, type LoadedWorld } from '../src/engine/world';
import type { MoveInput } from '../src/game/movement';

const STEP = 1 / 60;
let havok: HavokPhysicsWithBindings;

beforeAll(async () => {
  const wasm = readFileSync(createRequire(import.meta.url).resolve('@babylonjs/havok/lib/esm/HavokPhysics.wasm'));
  havok = await loadHavok({ wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
});

async function setup(): Promise<{ scene: Scene; world: LoadedWorld }> {
  const scene = new Scene(new NullEngine());
  scene.useRightHandedSystem = true;
  enablePhysics(scene, havok, playerConfig.gravity);
  const glb = new Uint8Array(readFileSync('public/assets/world/ausschnitt_v1.glb'));
  const world = await loadWorld(scene, ausschnittWorld, glb, {
    pluginExtension: '.glb',
    pluginOptions: { gltf: { skipMaterials: true } },
  });
  return { scene, world };
}

function walk(scene: Scene, motor: CharacterMotor, seconds: number, move: Partial<MoveInput>): Vector3 {
  const input: MoveInput = { forward: 0, right: 0, sprint: false, walk: false, jump: false, cameraYaw: 0, ...move };
  const feet = new Vector3();
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    motor.update(input, STEP);
    stepPhysics(scene, STEP);
  }
  motor.getFeetToRef(feet);
  return feet;
}

describe('Gelände im Ausschnitt', () => {
  it('trägt die Figur vom Start in die Talhänge hinauf', async () => {
    const { scene, world } = await setup();
    const spawn = world.markers.get('marker_spawn_01');
    if (!spawn) throw new Error('Startmarker fehlt');
    const motor = new CharacterMotor(scene, playerConfig, spawn.clone(), 0);
    const ground = world.meshes.find((mesh) => mesh.name === 'boden_sicht');
    if (!ground) throw new Error('Boden fehlt');

    // Nach Osten aus dem Tal heraus.
    const cameraYaw = -Math.PI / 2;
    walk(scene, motor, 14, { forward: 1, sprint: true, cameraYaw });
    const end = walk(scene, motor, 1, { cameraYaw });

    expect(Math.abs(end.x - spawn.x)).toBeGreaterThan(25);
    expect(end.y).toBeGreaterThan(2);
    const hit = new Ray(new Vector3(end.x, 100, end.z), Vector3.Down(), 200).intersectsMesh(ground);
    expect(hit.pickedPoint).toBeTruthy();
    expect(Math.abs(end.y - (hit.pickedPoint?.y ?? 0))).toBeLessThan(0.6);
  }, 60_000);

  it('zeichnet nichts wegen der Eckfarben als durchsichtig', async () => {
    const { world } = await setup();
    const blended = world.meshes.filter((mesh) => mesh instanceof Mesh && mesh.hasVertexAlpha);
    expect(blended.map((mesh) => mesh.name)).toEqual([]);
  }, 60_000);

  it('dreht die Seitenwände des Hauses in Wandrichtung', async () => {
    const { world } = await setup();
    const side = world.meshes.filter((mesh) => mesh.name.startsWith('Wall_Plaster_Straight'));
    const turned = side.filter((mesh) => {
      mesh.computeWorldMatrix(true);
      const size = mesh.getBoundingInfo().boundingBox.extendSizeWorld;
      return size.z > size.x;
    });
    expect(turned.length).toBeGreaterThanOrEqual(6);
  }, 60_000);
});

describe('Weg zur Höhle', () => {
  it('führt vom Start über Lager und Bach zu Fuß bis vor die Höhle', async () => {
    const { scene, world } = await setup();
    const at = (id: string) => {
      const marker = world.markers.get(id);
      if (!marker) throw new Error(`Marker ${id} fehlt`);
      return marker;
    };
    const motor = new CharacterMotor(scene, playerConfig, at('marker_spawn_01').clone(), 0);
    // Östlich am Feuer vorbei, hinter dem Haus herum, dann den Pfad entlang (Spielkoordinaten x, z).
    const route = [
      [2, 17], [1, 3], [-7, -1], [-9, -9], [-15, -17], [-23, -23], [-31, -31],
      [at('marker_axe_01').x + 1, at('marker_axe_01').z + 1],
    ] as const;
    const feet = motor.getFeetToRef(new Vector3()).clone();
    for (const [x, z] of route) {
      let left = 30;
      while (Math.hypot(x - feet.x, z - feet.z) > 0.8 && left > 0) {
        feet.copyFrom(walk(scene, motor, 0.1, { forward: 1, cameraYaw: Math.atan2(-(x - feet.x), -(z - feet.z)) }));
        left -= 0.1;
      }
      expect(left, `Wegpunkt ${x}/${z}, stehen geblieben bei ${feet.x.toFixed(1)}/${feet.z.toFixed(1)}`).toBeGreaterThan(0);
    }
    expect(feet.y).toBeCloseTo(at('marker_axe_01').y, 0);
  }, 60_000);

  it('lässt die Figur vor der Öffnung in die Höhle hineingehen, bis zur dunklen Rückwand', async () => {
    const { scene, world } = await setup();
    const cave = world.markers.get('marker_cave_01');
    if (!cave) throw new Error('Marker marker_cave_01 fehlt');
    // Richtung von der Höhle nach draußen (wie `OUT` in tools/blender/ausschnitt_orte.py, Spielkoordinaten x, z).
    const out = [Math.SQRT1_2, Math.SQRT1_2] as const;
    const at = (k: number) => [cave.x + k * out[0], cave.z + k * out[1]] as const;
    const [sx, sz] = at(5);
    const motor = new CharacterMotor(scene, playerConfig, new Vector3(sx, cave.y + 2, sz), 0);
    walk(scene, motor, 1, {});
    // Vor der Öffnung (k = 5) zur Mitte des Gangs (k = -1.8), die Rückwand liegt bei k = -2.9.
    const [tx, tz] = at(-1.8);
    const feet = motor.getFeetToRef(new Vector3()).clone();
    let left = 30;
    while (Math.hypot(tx - feet.x, tz - feet.z) > 0.3 && left > 0) {
      feet.copyFrom(walk(scene, motor, 0.1, { forward: 1, cameraYaw: Math.atan2(-(tx - feet.x), -(tz - feet.z)) }));
      left -= 0.1;
    }
    expect(left, `stehen geblieben bei ${feet.x.toFixed(1)}/${feet.z.toFixed(1)}`).toBeGreaterThan(0);
    // Der Boden im Gang ist eben: Die Figur steigt nicht den Buckel hinauf.
    expect(feet.y).toBeCloseTo(cave.y, 1);
  }, 60_000);

  it('stellt das Tier auf seinen Marker vor der Höhle', async () => {
    const { world } = await setup();
    const marker = world.markers.get('marker_wolf_01');
    const [x, y, z] = beastData.spawn.position;
    expect(marker?.x).toBeCloseTo(x, 1);
    expect(marker?.y).toBeCloseTo(y, 1);
    expect(marker?.z).toBeCloseTo(z, 1);
  }, 60_000);
});

describe('thinMatrixFor', () => {
  it('rechnet die Quelle zurück in die Welt der Kopie', () => {
    const source = Matrix.Translation(3, 0, -4);
    const copy = Matrix.Translation(-12, 1, 7);
    const back = thinMatrixFor(source, copy).multiply(source);
    for (let i = 0; i < 16; i++) expect(back.m[i]).toBeCloseTo(copy.m[i] ?? NaN, 5);
  });
});
