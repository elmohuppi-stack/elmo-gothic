import { Engine } from '@babylonjs/core/Engines/engine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import havokWasmUrl from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url';
import { FixedStepLoop } from './core/FixedStepLoop';
import { cameraConfig, levelData, playerConfig, renderConfig } from './data';
import { DebugOverlay } from './debug/DebugOverlay';
import { CharacterMotor } from './engine/CharacterMotor';
import { buildLevel } from './engine/level';
import { enablePhysics, loadHavok, stepPhysics } from './engine/physics';
import { InputManager } from './input/InputManager';
import { Overlay } from './ui/overlay';
import './ui/style.css';
import { createLighting } from './view/lighting';
import { PlayerView } from './view/PlayerView';
import { ThirdPersonCamera } from './view/ThirdPersonCamera';

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Element #${id} fehlt`);
  return found as T;
}

async function start(overlay: Overlay): Promise<void> {
  const canvas = element<HTMLCanvasElement>('game');
  const params = new URLSearchParams(location.search);
  // Nur beim Entwickeln: ohne Maussperre spielen, z. B. für automatische Prüfungen.
  const noLock = import.meta.env.DEV && params.has('nolock');

  const engine = new Engine(canvas, true, { stencil: false }, false);
  if (engine.webGLVersion < 2) throw new Error('Dieser Browser unterstützt WebGL 2 nicht.');
  const resize = () => {
    // Retina-Displays liefern sonst mehr Pixel, als die GPU flüssig schafft.
    const ratio = Number(params.get('res')) || Math.min(window.devicePixelRatio, renderConfig.maxPixelRatio);
    engine.setHardwareScalingLevel(1 / ratio);
    engine.resize();
  };
  resize();
  window.addEventListener('resize', resize);

  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.skipPointerMovePicking = true;

  const havok = await loadHavok({ locateFile: () => havokWasmUrl });
  enablePhysics(scene, havok, playerConfig.gravity);
  const levelMeshes = buildLevel(scene, levelData);

  const spawn = Vector3.FromArray(levelData.spawn.position);
  const motor = new CharacterMotor(scene, playerConfig, spawn, levelData.spawn.yaw);
  const playerView = new PlayerView(scene, playerConfig);
  const camera = new ThirdPersonCamera(scene, cameraConfig, levelData.spawn.yaw);
  const lighting = createLighting(scene, renderConfig, [...levelMeshes.slice(1), ...playerView.meshes], levelMeshes);

  const input = new InputManager(canvas);
  const debug = new DebugOverlay(element('debug'), scene);
  input.onToggleDebug = () => debug.toggle();

  const loop = new FixedStepLoop();
  const previous = motor.getFeetToRef(new Vector3());
  const current = previous.clone();
  const feet = previous.clone();
  let previousFacing = motor.state.facing;
  let steps = 0;
  let playing = false;

  const pause = () => {
    if (!playing) return;
    playing = false;
    input.clear();
    overlay.show('Pause', 'Klicken zum Fortsetzen');
  };
  const resume = () => {
    playing = true;
    loop.reset();
    input.clear();
    overlay.hide();
    canvas.focus();
  };

  overlay.onClick(() => {
    if (noLock) return resume();
    // Neuere Browser liefern ein Promise, ältere nichts.
    const request = canvas.requestPointerLock() as Promise<void> | undefined;
    request?.catch(() => overlay.show('Maus nicht gesperrt', 'Kurz warten und noch einmal klicken.'));
  });
  document.addEventListener('pointerlockchange', () => (document.pointerLockElement === canvas ? resume() : pause()));
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  const simulate = (dt: number) => {
    previous.copyFrom(current);
    previousFacing = motor.state.facing;
    motor.update(input.takeMoveInput(camera.yaw), dt);
    stepPhysics(scene, dt);
    motor.getFeetToRef(current);
    if (current.y < levelData.killHeight) {
      motor.teleport(spawn);
      motor.getFeetToRef(current);
      previous.copyFrom(current);
    }
    steps++;
  };

  engine.runRenderLoop(() => {
    const frameSeconds = engine.getDeltaTime() / 1000;
    const alpha = playing ? loop.advance(frameSeconds, simulate) : 1;
    Vector3.LerpToRef(previous, current, alpha, feet);

    const mouse = input.takeMouseDelta();
    if (playing) camera.rotate(mouse.x, mouse.y);
    camera.update(feet, Math.min(frameSeconds, 0.1));

    playerView.root.position.copyFrom(feet);
    const turn = motor.state.facing - previousFacing;
    playerView.root.rotation.y = previousFacing + Math.atan2(Math.sin(turn), Math.cos(turn)) * alpha;
    playerView.setVisible(camera.distance > cameraConfig.hidePlayerBelow);
    lighting.follow(feet);

    scene.render();
    debug.update(frameSeconds, () => [
      `Position       ${feet.x.toFixed(1)} / ${feet.y.toFixed(1)} / ${feet.z.toFixed(1)}`,
      `Boden          ${motor.state.onGround ? 'ja' : 'nein'}`,
      `Schritte       ${steps}`,
    ]);
  });

  overlay.show(
    'Elmo-Gothic',
    'Klicken zum Spielen',
    'WASD laufen · Umschalt sprinten · Leertaste springen · Maus Kamera · Esc Pause',
  );
  if (import.meta.env.DEV) Object.assign(window, { game: { motor, camera, scene, engine } });
}

const overlay = new Overlay(element('overlay'));
overlay.show('Elmo-Gothic', 'Lädt …');
start(overlay).catch((error: unknown) => {
  console.error(error);
  overlay.show('Start fehlgeschlagen', error instanceof Error ? error.message : String(error));
});
