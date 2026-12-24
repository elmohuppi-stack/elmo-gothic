import type { MoveInput } from '../game/movement';
import { readButtons } from './mouse';
import type { FighterInput, Special } from '../game/combat/fighter';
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
  weapon: ['KeyR'],
  block: ['KeyQ'],
  attack: ['KeyF'],
  spin: ['KeyX'],
  thrust: ['KeyV'],
  heavy: ['KeyG'],
  interact: ['KeyE'],
  journal: ['KeyJ'],
  inventory: ['KeyI'],
} as const;
/** Antworten im Gespräch */
const CHOICES = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];

const GAME_KEYS = new Set<string>([...Object.values(KEYS).flat(), ...CHOICES]);

/** Übersetzt Tasten und Maus in Aktionen. Spiellogik sieht nie Tastencodes. */
export class InputManager {
  private readonly held = new Set<string>();
  private jumpPressed = false;
  private weaponPressed = false;
  private attackPressed = false;
  private special: Special | null = null;
  private mouse = { attack: false, block: false };
  private mouseX = 0;
  private mouseY = 0;
  onToggleDebug: () => void = () => undefined;
  onToggleTuning: () => void = () => undefined;
  onNextMood: () => void = () => undefined;
  onPadPause: () => void = () => undefined;
  onToggleHelp: () => void = () => undefined;
  /** In Kampfhaltung gehen A und D zur Seite, sonst drehen sie die Kamera. Die Pfeile drehen immer. */
  stance = false;
  /** Im Gespräch wählen die Ziffern Antworten, sie lösen dann nichts anderes aus. */
  talking = false;
  onInteract: () => void = () => undefined;
  onChoice: (index: number) => void = () => undefined;
  onToggleJournal: () => void = () => undefined;
  onToggleInventory: () => void = () => undefined;
  private pad: PadActions | undefined;

  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (event) => {
      if (!GAME_KEYS.has(event.code) || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      if (event.repeat) return;
      if (this.talking && CHOICES.includes(event.code)) return this.onChoice(CHOICES.indexOf(event.code));
      this.held.add(event.code);
      if (this.matches(KEYS.interact, event.code)) this.onInteract();
      if (this.matches(KEYS.journal, event.code)) this.onToggleJournal();
      if (this.matches(KEYS.inventory, event.code)) this.onToggleInventory();
      if (this.matches(KEYS.jump, event.code)) this.jumpPressed = true;
      if (this.matches(KEYS.weapon, event.code)) this.weaponPressed = true;
      if (this.matches(KEYS.attack, event.code)) this.attackPressed = true;
      if (this.matches(KEYS.spin, event.code)) this.special = 'spin';
      if (this.matches(KEYS.thrust, event.code)) this.special = 'thrust';
      if (this.matches(KEYS.heavy, event.code)) this.special = 'heavy';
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
      // Eine zweite Maustaste kommt nur hier an.
      if (event.target === canvas) this.readMouse(event.buttons);
      if (document.pointerLockElement !== canvas) return;
      this.mouseX += event.movementX;
      this.mouseY += event.movementY;
    });
    canvas.addEventListener('pointerdown', (event) => this.readMouse(event.buttons));
    window.addEventListener('pointerup', (event) => this.readMouse(event.buttons));
    window.addEventListener('pointercancel', () => this.readMouse(0));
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
  takeFightInput(): Omit<FighterInput, 'dodge' | 'onGround'> {
    const input = {
      toggle: this.weaponPressed,
      attackPressed: this.attackPressed,
      attackDown: this.mouse.attack || this.down(KEYS.attack),
      special: this.special,
      blockDown: this.mouse.block || this.down(KEYS.block),
    };
    this.weaponPressed = false;
    this.attackPressed = false;
    this.special = null;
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
    this.special = null;
    this.mouse = { attack: false, block: false };
    this.mouseX = 0;
    this.mouseY = 0;
  }

  private readMouse(buttons: number): void {
    const { state, attackPressed } = readButtons(this.mouse, buttons);
    this.mouse = state;
    this.attackPressed ||= attackPressed;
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
