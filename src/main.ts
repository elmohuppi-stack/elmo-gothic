import { Engine } from '@babylonjs/core/Engines/engine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import havokWasmUrl from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url';
import { createCombat } from './combat';
import { FixedStepLoop } from './core/FixedStepLoop';
import { ambienceConfig, animationConfig, ausschnittWorld, beastData, cameraConfig, clockConfig, combatConfig, combatPoseConfig, controlGroups, feedbackConfig, soundsConfig, levelData, moodData, playerConfig, renderConfig, testBlockWorld } from './data';
import type { WorldData } from './data';
import type { SaveGame } from './data/saveSchema';
import { createStoryState } from './game/story/state';
import { GameClock, entryAt, parseClockTime } from './core/GameClock';
import { DebugOverlay } from './debug/DebugOverlay';
import { createTuning } from './debug/tuning';
import { createStory } from './story';
import { CharacterMotor } from './engine/CharacterMotor';
import { buildLevel } from './engine/level';
import { Ambience } from './engine/ambience';
import { CombatSounds } from './engine/combatSounds';
import { assetUrl } from './engine/assetUrl';
import { applyGroundTexture, loadWorld } from './engine/world';
import { enablePhysics, loadHavok, stepPhysics } from './engine/physics';
import { createAnimationState, headingOf, updateAnimation } from './game/animation';
import { createCombatPose, updateCombatPose } from './game/combat/pose';
import { follow } from './game/math';
import { InputManager } from './input/InputManager';
import { CombatHud } from './ui/combatHud';
import { DefeatScreen } from './ui/defeatScreen';
import { HelpPanel } from './ui/helpPanel';
import { Overlay, type MenuAction } from './ui/overlay';
import { readSound, saveSound } from './ui/soundSetting';
import { createSession } from './session';
import './ui/style.css';
import { CameraShake } from './view/CameraShake';
import { screenPoint } from './view/screenPoint';
import { createLighting } from './view/lighting';
import { CharacterView } from './view/CharacterView';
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
  // Nur beim Entwickeln: Stilprobe auf leerem Boden statt Testparcours.
  const probing = import.meta.env.DEV && params.has('stilprobe');
  // Standard ist der Ausschnitt aus Blender (auch im Live-Build). ?welt=test gibt es nur beim Entwickeln.
  const worldName = probing ? null : (import.meta.env.DEV ? params.get('welt') : null) ?? 'ausschnitt';
  const worlds: Record<string, { data: WorldData; file: string; spawn: string }> = {
    test: { data: testBlockWorld, file: 'test_block', spawn: 'marker_spawn_test_01' },
    ausschnitt: { data: ausschnittWorld, file: 'ausschnitt_v1', spawn: 'marker_spawn_01' },
  };
  const chosen = worldName ? worlds[worldName] : undefined;
  const world = chosen
    ? await loadWorld(scene, chosen.data, assetUrl(`world/${chosen.file}.glb`))
    : undefined;
  if (world) {
    const ground = (map: string): string => assetUrl(`textures/ground/forrest_ground_01_${map}_512.jpg`);
    applyGroundTexture(scene, world, { color: ground('diff'), normal: ground('nor') }, 4);
  }
  const level = probing ? { ...levelData, boxes: levelData.boxes.slice(0, 1), dummies: [] } : world ? { ...levelData, boxes: [], dummies: [] } : levelData;
  const levelMeshes = [...buildLevel(scene, level), ...(world?.meshes ?? [])];
  const probe = probing ? await (await import('./debug/stilprobe')).buildStyleProbe(scene, params.get('stilprobe') === 'mix' ? 'mix' : 'all') : undefined;

  const spawn = ((chosen && world?.markers.get(chosen.spawn)) || Vector3.FromArray(levelData.spawn.position)).clone();
  // Nur beim Entwickeln: ?ort=x,y,z setzt die Figur um, ?blick=Grad dreht sie (0 = Norden, positiv = links).
  const place = import.meta.env.DEV ? params.get('ort')?.split(',').map(Number) : undefined;
  if (place?.length === 3 && place.every(Number.isFinite)) spawn.copyFromFloats(place[0] ?? 0, place[1] ?? 0, place[2] ?? 0);
  const yaw = import.meta.env.DEV && params.has('blick') ? (Number(params.get('blick')) * Math.PI) / 180 : levelData.spawn.yaw;
  const motor = new CharacterMotor(scene, playerConfig, spawn, yaw);
  const playerView = await CharacterView.load(scene, playerConfig.height);
  const camera = new ThirdPersonCamera(scene, cameraConfig, yaw);
  const lighting = createLighting(
    scene,
    renderConfig,
    [...(world ? world.casters : levelMeshes.slice(1)), ...playerView.meshes, ...(probe?.casters ?? [])],
    [...levelMeshes, ...(probe?.receivers ?? [])],
  );
  // Die Spieluhr wählt die Stimmung nach Uhrzeit. ?mood= fixiert sie (nur Entwicklung).
  const startMinutes = (import.meta.env.DEV && parseClockTime(params.get('zeit') ?? '')) || clockConfig.startMinutes;
  const clock = new GameClock(startMinutes, clockConfig.minutesPerSecond);
  const fixedMood = import.meta.env.DEV && params.has('mood');
  const clockMood = () => entryAt(clock.current, clockConfig.schedule)?.mood ?? 'tag';
  let scheduledMood = clockMood();
  let moodIndex = Math.max(
    moodData.findIndex((mood) => mood.id === (fixedMood ? params.get('mood') : scheduledMood)),
    0,
  );
  const ambience = new Ambience(ambienceConfig);
  let soundOn = readSound();
  ambience.setEnabled(soundOn);
  const sounds = new CombatSounds(soundsConfig);
  sounds.setEnabled(soundOn);
  overlay.setSound(soundOn);
  overlay.onToggleSound(() => {
    soundOn = !soundOn;
    saveSound(soundOn);
    ambience.setEnabled(soundOn);
    sounds.setEnabled(soundOn);
    overlay.setSound(soundOn);
  });
  const applyMood = () => {
    const mood = moodData[moodIndex];
    if (!mood) return;
    lighting.apply(mood);
    ambience.setMood(mood.id);
  };
  applyMood();
  const syncMood = () => {
    if (fixedMood) return;
    const id = clockMood();
    if (id === scheduledMood) return;
    scheduledMood = id;
    moodIndex = Math.max(
      moodData.findIndex((mood) => mood.id === id),
      0,
    );
    applyMood();
  };

  const input = new InputManager(canvas);
  const debug = new DebugOverlay(element('debug'), scene);
  input.onToggleDebug = () => debug.toggle();
  input.onNextMood = () => {
    moodIndex = (moodIndex + 1) % moodData.length;
    applyMood();
  };
  const tuning = createTuning(element('tuning'), playerConfig, cameraConfig, animationConfig);
  input.onToggleTuning = () => tuning.toggle();

  const shake = new CameraShake(feedbackConfig.shakeTime);
  const calmCamera = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fightRoot = element('fight');
  const fightHud = new CombatHud(fightRoot);
  const combat = createCombat(scene, (node) => playerView.attachToHand(node), level.dummies, levelMeshes, combatConfig, beastData, {
    radius: playerConfig.radius,
    height: playerConfig.height,
  }, feedbackConfig, (strength, hurt) => {
    if (!calmCamera.matches) shake.trigger(strength);
    if (hurt) fightHud.flashHurt();
  }, (cue) => sounds.play(cue), () => story?.armed() ?? true);
  lighting.addCasters(combat.casters);
  // Die Geschichte braucht die Orte aus dem Ausschnitt.
  const story = worldName === 'ausschnitt' && world ? await createStory(scene, world.markers, element('story'), playerConfig.height, () => session?.markDirty()) : undefined;
  if (story) {
    lighting.addCasters(story.casters);
    input.onInteract = () => playing && story.interact();
    input.onChoice = (index) => playing && story.select(index);
    input.onToggleJournal = () => playing && story.toggle('journal');
    input.onToggleInventory = () => playing && story.toggle('inventory');
  }
  const hud = element('combat');
  const defeat = new DefeatScreen(element('defeat'));
  const loop = new FixedStepLoop();
  const previous = motor.getFeetToRef(new Vector3());
  const current = previous.clone();
  const feet = previous.clone();
  let previousFacing = motor.state.facing;
  let steps = 0;
  let animation = createAnimationState();
  let pose = createCombatPose();
  // Schon auf dem Startbild stehen statt T-Pose.
  playerView.animate(animation, pose, animationConfig.landClipRatio);
  let playing = false;
  let beastWasAlive = true;

  const pause = () => {
    if (!playing) return;
    playing = false;
    input.clear();
    combat.interrupt();
    hud.hidden = true;
    playerView.setPaused(true);
    ambience.hush();
    help.setAvailable(false);
    session?.update();
    overlay.showMenu('Pause', 'Weiterspielen', undefined, pauseActions());
  };
  const resume = () => {
    playing = true;
    ambience.play();
    loop.reset();
    input.clear();
    overlay.hide();
    help.setAvailable(true);
    playerView.setPaused(false);
    canvas.focus();
  };

  const help = new HelpPanel(element('help'), controlGroups);
  input.onToggleHelp = () => (playing ? help.toggle() : overlay.toggleControls());
  overlay.onPlay(() => {
    // Erst die Klick-Geste erlaubt Audio, deshalb hier und nicht beim Fortsetzen.
    ambience.start();
    sounds.start();
    if (noLock) return resume();
    // Neuere Browser liefern ein Promise, ältere nichts.
    const request = canvas.requestPointerLock() as Promise<void> | undefined;
    request?.catch(() => overlay.showMenu('Maus nicht gesperrt', 'Weiterspielen', 'Kurz warten und noch einmal klicken.'));
  });
  document.addEventListener('pointerlockchange', () => (document.pointerLockElement === canvas ? resume() : pause()));
  // Mit Maussperre behält der Browser Esc für sich. Ohne Sperre (Gamepad, ?nolock) kommt die Taste an.
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || event.repeat) return;
    if (playing) pause();
    else overlay.back();
  });
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  input.onPadPause = () => {
    if (playing) {
      pause();
      if (document.pointerLockElement) document.exitPointerLock();
    } else resume();
  };

  /** Neuer Versuch: am Startpunkt oder dort, wo zuletzt gespeichert wurde. */
  const restart = (saved: SaveGame | null = null) => {
    combat.restart(saved?.player && { hp: saved.player.hp, beastAlive: saved.beast.alive });
    beastWasAlive = saved?.beast.alive ?? true;
    story?.load(saved?.story ?? createStoryState());
    clock.set(saved?.worldTimeMinutes ?? startMinutes);
    input.clear();
    const facing = saved?.player.yaw ?? yaw;
    motor.teleport(saved ? Vector3.FromArray(saved.player.position) : spawn, facing);
    motor.getFeetToRef(current);
    previous.copyFrom(current);
    feet.copyFrom(current);
    previousFacing = facing;
    camera.reset(facing);
    animation = createAnimationState();
    pose = createCombatPose();
  };
  const session = story
    ? await createSession({
        snapshot: () => {
          const { hp, beastAlive } = combat.snapshot;
          return {
            schemaVersion: 1,
            worldTimeMinutes: clock.current,
            // Etwas über dem Boden, damit die Figur beim Laden nicht darin steckt.
            player: { position: [current.x, current.y + 0.05, current.z], yaw: motor.state.facing, hp },
            beast: { alive: beastAlive },
            story: story.state,
          };
        },
        apply: restart,
        busy: () => combat.engaged || story.talking || !motor.state.onGround,
        notify: (text) => story.notify(text),
      })
    : undefined;
  const newGame: MenuAction = {
    label: 'Neues Spiel',
    confirm: 'Spielstand löschen und neu beginnen?',
    run: () => (session ? session.newGame() : restart()),
  };
  const pauseActions = (): MenuAction[] =>
    session
      ? [
          { label: combat.engaged ? 'Speichern (nicht im Kampf)' : 'Speichern', disabled: combat.engaged || story?.talking, run: () => session.save() },
          { label: 'Letzten Stand laden', disabled: !session.hasSave, run: () => session.load() },
          newGame,
        ]
      : [newGame];

  const simulate = (dt: number) => {
    previous.copyFrom(current);
    previousFacing = motor.state.facing;
    // Kurzer Stillstand beim Treffer. Eingaben bleiben bis zum nächsten Schritt liegen.
    if (combat.frozen(dt)) return;
    clock.advance(dt);
    input.stance = combat.state.drawn;
    let move = input.takeMoveInput(camera.yaw);
    let keys = input.takeFightInput();
    // Im Gespräch steht die Figur still.
    input.talking = story?.talking ?? false;
    if (input.talking) {
      move = { ...move, forward: 0, right: 0, jump: false };
      keys = { toggle: false, attackPressed: false, attackDown: false, special: null, blockDown: false };
    }
    // Tastendrücke aus dem Sturz sind hier schon verbraucht, sie lösen nichts aus.
    if (combat.canRetry && (move.jump || keys.attackPressed)) return session ? session.load() : restart();
    motor.update(combat.restrict(move, keys, motor.state.onGround, current, motor.state.facing), dt);
    stepPhysics(scene, dt);
    motor.getFeetToRef(current);
    combat.update({
      feet: current,
      facing: motor.state.facing,
      onGround: motor.state.onGround,
      speed: Math.hypot(motor.state.velocity.x, motor.state.velocity.z),
      dt,
    });
    if (current.y < levelData.killHeight) {
      motor.teleport(spawn);
      motor.getFeetToRef(current);
      previous.copyFrom(current);
    }
    const alive = combat.snapshot.beastAlive;
    if (alive !== beastWasAlive && !alive) session?.markDirty();
    beastWasAlive = alive;
    session?.update();
    const { velocity, onGround, facing } = motor.state;
    pose = updateCombatPose(pose, combat.state, facing, combatConfig, combatPoseConfig, dt);
    animation = updateAnimation(
      animation,
      { speed: Math.hypot(velocity.x, velocity.z), verticalSpeed: velocity.y, onGround, heading: headingOf(velocity, facing) },
      playerConfig,
      animationConfig,
      dt,
    );
    steps++;
  };

  engine.runRenderLoop(() => {
    const frameSeconds = engine.getDeltaTime() / 1000;
    input.pollGamepad();
    const alpha = playing ? loop.advance(frameSeconds, simulate) : 1;
    const shownHeight = feet.y;
    Vector3.LerpToRef(previous, current, alpha, feet);
    // Am Boden die Höhe glätten, damit Stufen nicht wackeln; Sprünge und Stürze bleiben direkt.
    const { onGround, coyote } = motor.state;
    if (onGround || coyote > 0) feet.y = follow(shownHeight, feet.y, renderConfig.stepSmoothing, Math.min(frameSeconds, 0.1));

    const mouse = input.takeMouseDelta();
    if (playing) {
      camera.rotate(mouse.x, mouse.y);
      camera.rotateKeys(input.turn, Math.min(frameSeconds, 0.1));
      camera.rotateStick(input.look.x, input.look.y, Math.min(frameSeconds, 0.1));
      playerView.animate(animation, pose, animationConfig.landClipRatio);
    }
    input.talking = story?.talking ?? false;
    ambience.update(story?.update(feet, camera.yaw, playing, Math.min(frameSeconds, 0.1)) ?? 1);
    camera.update(feet, Math.min(frameSeconds, 0.1), combat.state.drawn || combat.enemy !== null, shake.next(frameSeconds));

    playerView.root.position.copyFrom(feet);
    const turn = motor.state.facing - previousFacing;
    playerView.root.rotation.y = previousFacing + Math.atan2(Math.sin(turn), Math.cos(turn)) * alpha;
    const playerVisible = camera.distance > cameraConfig.hidePlayerBelow;
    playerView.setVisible(playerVisible);
    combat.render(playerVisible, playing ? frameSeconds : 0);
    fightRoot.hidden = !playing;
    const enemy = combat.enemy;
    fightHud.update(combat.vitals, enemy && { ...enemy, at: screenPoint(scene, camera.camera, enemy.head, canvas) });
    const status = playing ? combat.status() : '';
    hud.hidden = !status;
    if (hud.textContent !== status) hud.textContent = status;
    defeat.update(combat.defeated, combat.canRetry);
    lighting.follow(feet);
    syncMood();

    scene.render();
    debug.update(frameSeconds, () => [
      `Position       ${feet.x.toFixed(1)} / ${feet.y.toFixed(1)} / ${feet.z.toFixed(1)}`,
      `Boden          ${motor.state.onGround ? 'ja' : 'nein'}`,
      `Animation      ${animation.clip}`,
      `Angriff        ${combat.state.attack.kind ?? '-'} ${combat.state.attack.phase}`,
      `Uhrzeit        ${clock.format()}`,
      `Stimmung       ${moodData[moodIndex]?.id} (N)`,
      `Schritte       ${steps}`,
    ]);
  });

  const note = session?.damaged ? 'Der gespeicherte Stand ist beschädigt. Es beginnt ein neues Spiel.' : undefined;
  overlay.showMenu('Elmo-Gothic', session?.hasSave ? 'Weiterspielen' : 'Spielen', note, session?.hasSave ? [newGame] : []);
  if (import.meta.env.DEV) {
    const game = { motor, camera, scene, engine, view: playerView, animation: () => animation, combat, story };
    Object.assign(window, { game });
  }
}

const overlay = new Overlay(element('overlay'), controlGroups);
overlay.show('Elmo-Gothic', 'Lädt …');
start(overlay).catch((error: unknown) => {
  console.error(error);
  overlay.show('Start fehlgeschlagen', error instanceof Error ? error.message : String(error));
});
