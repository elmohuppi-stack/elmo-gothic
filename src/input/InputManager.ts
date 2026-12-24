import type { MoveInput } from '../game/movement';
import { mapPad, type PadActions } from './gamepad';

const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA'],
  right: ['KeyD'],
  turnLeft: ['ArrowLeft'],
  turnRight: ['ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  walk: ['AltLeft', 'AltRight'],
  tuning: ['KeyT'],
  mood: ['KeyN'],
  debug: ['F3', 'Backquote'],
  help: ['KeyH'],
  weapon: ['Digit1'],
  block: ['KeyQ'],
} as const;

const GAME_KEYS = new Set<string>(Object.values(KEYS).flat());

/** Übersetzt Tasten und Maus in Aktionen. Spiellogik sieht nie Tastencodes. */
export class InputManager {
  private readonly held = new Set<string>();
  private jumpPressed = false;
  private weaponPressed = false;
  private attackPressed = false;
  private attackDown = false;
  private blockMouse = false;
  private mouseX = 0;
  private mouseY = 0;
  onToggleDebug: () => void = () => undefined;
  onToggleTuning: () => void = () => undefined;
  onNextMood: () => void = () => undefined;
  onPadPause: () => void = () => undefined;
  onToggleHelp: () => void = () => undefined;
  /** In Kampfhaltung gehen A und D zur Seite, sonst drehen sie die Kamera. Die Pfeile drehen immer. */
  stance = false;
  private pad: PadActions | undefined;

  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (event) => {
      if (!GAME_KEYS.has(event.code) || event.metaKey) return;
      event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      if (this.matches(KEYS.jump, event.code)) this.jumpPressed = true;
      if (this.matches(KEYS.weapon, event.code)) this.weaponPressed = true;
      if (this.matches(KEYS.debug, event.code)) this.onToggleDebug();
      if (this.matches(KEYS.tuning, event.code)) this.onToggleTuning();
      if (this.matches(KEYS.help, event.code)) this.onToggleHelp();
      if (this.matches(KEYS.mood, event.code) && !event.repeat) this.onNextMood();
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => this.clear());
    // Pointer- statt Maus-Ereignisse: Babylon unterdrückt bei pointerdown die Maus-Folgeereignisse,
    // mousedown käme nie an und mousemove fiele bei gehaltener Taste aus.
    document.addEventListener('pointermove', (event) => {
      if (document.pointerLockElement !== canvas) return;
      this.mouseX += event.movementX;
      this.mouseY += event.movementY;
    });
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      this.attackPressed = true;
      this.attackDown = true;
    });
    window.addEventListener('pointerup', (event) => {
      if (event.button === 0) this.attackDown = false;
    });
    window.addEventListener('pointercancel', () => (this.attackDown = false));
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button === 2) this.blockMouse = true;
    });
    window.addEventListener('pointerup', (event) => {
      if (event.button === 2) this.blockMouse = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** Einmal je Bild: Gamepads melden nichts von selbst. */
  pollGamepad(): void {
    const device = navigator.getGamepads?.().find((pad) => pad?.mapping === 'standard');
    const previous = this.pad;
    this.pad = device
      ? mapPad(
          device.axes,
          device.buttons.map((button) => button.pressed),
        )
      : undefined;
    if (this.pad?.jump && !previous?.jump) this.jumpPressed = true;
    if (this.pad?.pause && !previous?.pause) this.onPadPause();
  }

  get look(): { x: number; y: number } {
    return { x: this.pad?.lookX ?? 0, y: this.pad?.lookY ?? 0 };
  }

  /** Kameradrehung per Tastatur: -1 links, 1 rechts. */
  get turn(): number {
    const arrows = this.axis(KEYS.turnRight, KEYS.turnLeft);
    return this.stance ? arrows : arrows || this.axis(KEYS.right, KEYS.left);
  }

  /** Eingabe für genau einen Simulationsschritt; der Sprung wird dabei verbraucht. */
  takeMoveInput(cameraYaw: number): MoveInput {
    const jump = this.jumpPressed;
    this.jumpPressed = false;
    return {
      forward: this.axis(KEYS.forward, KEYS.back) || (this.pad?.forward ?? 0),
      right: (this.stance ? this.axis(KEYS.right, KEYS.left) : 0) || (this.pad?.right ?? 0),
      sprint: this.down(KEYS.sprint) || Boolean(this.pad?.sprint),
      walk: this.down(KEYS.walk),
      jump,
      cameraYaw,
      stance: this.stance,
    };
  }

  /** Kampfeingabe für genau einen Simulationsschritt. */
  takeFightInput(): { toggle: boolean; attackPressed: boolean; attackDown: boolean; blockDown: boolean } {
    const input = {
      toggle: this.weaponPressed,
      attackPressed: this.attackPressed,
      attackDown: this.attackDown,
      blockDown: this.blockMouse || this.down(KEYS.block),
    };
    this.weaponPressed = false;
    this.attackPressed = false;
    return input;
  }

  takeMouseDelta(): { x: number; y: number } {
    const delta = { x: this.mouseX, y: this.mouseY };
    this.mouseX = 0;
    this.mouseY = 0;
    return delta;
  }

  /** Beim Pausieren, damit keine Taste hängen bleibt. */
  clear(): void {
    this.held.clear();
    this.jumpPressed = false;
    this.weaponPressed = false;
    this.attackPressed = false;
    this.attackDown = false;
    this.blockMouse = false;
    this.mouseX = 0;
    this.mouseY = 0;
  }

  private matches(codes: readonly string[], code: string): boolean {
    return codes.includes(code);
  }

  private down(codes: readonly string[]): boolean {
    return codes.some((code) => this.held.has(code));
  }

  private axis(positive: readonly string[], negative: readonly string[]): number {
    return Number(this.down(positive)) - Number(this.down(negative));
  }
}
