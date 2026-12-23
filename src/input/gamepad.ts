/** Belegung nach dem „Standard Gamepad“ der Gamepad-API. */
export interface PadActions {
  forward: number;
  right: number;
  lookX: number;
  lookY: number;
  sprint: boolean;
  jump: boolean;
  pause: boolean;
}

const DEAD_ZONE = 0.18;

/** Stick mit runder Totzone; außerhalb davon steigt der Wert wieder bei null an. */
function stick(x: number, y: number): [number, number] {
  const length = Math.hypot(x, y);
  if (length <= DEAD_ZONE) return [0, 0];
  const scaled = Math.min((length - DEAD_ZONE) / (1 - DEAD_ZONE), 1) / length;
  return [x * scaled, y * scaled];
}

export function mapPad(axes: readonly number[], pressed: readonly boolean[]): PadActions {
  const [moveX, moveY] = stick(axes[0] ?? 0, axes[1] ?? 0);
  const [lookX, lookY] = stick(axes[2] ?? 0, axes[3] ?? 0);
  return {
    forward: -moveY || 0,
    right: moveX,
    lookX,
    lookY,
    // Rechter Trigger oder linker Stick gedrückt
    sprint: Boolean(pressed[7] || pressed[10]),
    jump: Boolean(pressed[0]),
    pause: Boolean(pressed[9]),
  };
}
