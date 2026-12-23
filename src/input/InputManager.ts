import type { MoveInput } from '../game/movement';

const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  debug: ['F3', 'Backquote'],
} as const;

const GAME_KEYS = new Set<string>(Object.values(KEYS).flat());

/** Übersetzt Tasten und Maus in Aktionen. Spiellogik sieht nie Tastencodes. */
export class InputManager {
  private readonly held = new Set<string>();
  private jumpPressed = false;
  private mouseX = 0;
  private mouseY = 0;
  onToggleDebug: () => void = () => undefined;

  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (event) => {
      if (!GAME_KEYS.has(event.code) || event.metaKey) return;
      event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      if (this.matches(KEYS.jump, event.code)) this.jumpPressed = true;
      if (this.matches(KEYS.debug, event.code)) this.onToggleDebug();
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

  /** Eingabe für genau einen Simulationsschritt; der Sprung wird dabei verbraucht. */
  takeMoveInput(cameraYaw: number): MoveInput {
    const jump = this.jumpPressed;
    this.jumpPressed = false;
    return {
      forward: this.axis(KEYS.forward, KEYS.back),
      right: this.axis(KEYS.right, KEYS.left),
      sprint: this.down(KEYS.sprint),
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
