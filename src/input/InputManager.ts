import type { MoveInput } from '../game/movement';
import { mapPad, type PadActions } from './gamepad';

const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  turnLeft: ['KeyA', 'ArrowLeft'],
  turnRight: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  walk: ['AltLeft', 'AltRight'],
  tuning: ['KeyT'],
  mood: ['KeyN'],
  debug: ['F3', 'Backquote'],
  help: ['KeyH'],
} as const;

const GAME_KEYS = new Set<string>(Object.values(KEYS).flat());

/** Übersetzt Tasten und Maus in Aktionen. Spiellogik sieht nie Tastencodes. */
export class InputManager {
  private readonly held = new Set<string>();
  private jumpPressed = false;
  private mouseX = 0;
  private mouseY = 0;
  onToggleDebug: () => void = () => undefined;
  onToggleTuning: () => void = () => undefined;
  onNextMood: () => void = () => undefined;
  onPadPause: () => void = () => undefined;
  onToggleHelp: () => void = () => undefined;
  private pad: PadActions | undefined;

  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (event) => {
      if (!GAME_KEYS.has(event.code) || event.metaKey) return;
      event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      if (this.matches(KEYS.jump, event.code)) this.jumpPressed = true;
      if (this.matches(KEYS.debug, event.code)) this.onToggleDebug();
      if (this.matches(KEYS.tuning, event.code)) this.onToggleTuning();
      if (this.matches(KEYS.help, event.code)) this.onToggleHelp();
      if (this.matches(KEYS.mood, event.code) && !event.repeat) this.onNextMood();
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('mousemove', (event) => {
      if (document.pointerLockElement !== canvas) return;
      this.mouseX += event.movementX;
      this.mouseY += event.movementY;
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
    return this.axis(KEYS.turnRight, KEYS.turnLeft);
  }

  /** Eingabe für genau einen Simulationsschritt; der Sprung wird dabei verbraucht. */
  takeMoveInput(cameraYaw: number): MoveInput {
    const jump = this.jumpPressed;
    this.jumpPressed = false;
    return {
      forward: this.axis(KEYS.forward, KEYS.back) || (this.pad?.forward ?? 0),
      // Seitwärts gibt es nur am Stick, die Tastatur dreht die Kamera.
      right: this.pad?.right ?? 0,
      sprint: this.down(KEYS.sprint) || Boolean(this.pad?.sprint),
      walk: this.down(KEYS.walk),
      jump,
      cameraYaw,
    };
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
