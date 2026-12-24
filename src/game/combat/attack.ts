/** Ablauf eines Angriffs: Ausholen, Treffen, Erholen. Reine Logik, Zeiten kommen aus den Daten. */
export const ATTACK_KINDS = ['light', 'heavy', 'thrust', 'spin', 'counter'] as const;
/** Stoß (`thrust`) und Wirbel (`spin`) haben eigene Tasten, der Konter folgt auf einen abgewehrten Treffer. */
export type AttackKind = (typeof ATTACK_KINDS)[number];
export type AttackPhase = 'idle' | 'windup' | 'active' | 'recover';

export interface AttackTiming {
  /** Ausholen in s; daran erkennt der Gegner den Schlag */
  windup: number;
  /** Trefferfenster in s */
  active: number;
  /** Erholen in s; so lange kommt kein neuer Schlag */
  recover: number;
  damage: number;
  /** von der Mitte der Figur bis an den Rand des Ziels, in m */
  reach: number;
  /** halber Trefferwinkel in Grad */
  halfAngle: number;
  /** Tempo nach vorn im Trefferfenster, in m/s */
  advance: number;
  /** bringt den Gegner aus dem Tritt */
  stuns: boolean;
}

export interface AttackConfig extends Record<AttackKind, AttackTiming> {
  /** so lange bleibt ein zu früher Angriffswunsch gemerkt, in s */
  bufferTime: number;
}

export interface AttackState {
  phase: AttackPhase;
  /** laufender Schlag, im Leerlauf null */
  kind: AttackKind | null;
  /** Folgeschlag aus der Gegenrichtung: zwei leichte Schläge ohne Pause wechseln sich ab */
  backhand: boolean;
  /** Zeit in der laufenden Phase, in s */
  time: number;
  /** in diesem Schlag schon getroffene Ziele */
  hitTargets: readonly string[];
  buffered: { kind: AttackKind; left: number } | null;
}

const NEXT: Record<Exclude<AttackPhase, 'idle'>, AttackPhase> = { windup: 'active', active: 'recover', recover: 'idle' };
/** gleicht Rundungsfehler beim Aufsummieren der Schritte aus */
const EPSILON = 1e-9;

export function createAttackState(): AttackState {
  return { phase: 'idle', kind: null, backhand: false, time: 0, hitTargets: [], buffered: null };
}

function start(kind: AttackKind, time: number, backhand = false): AttackState {
  return { phase: 'windup', kind, backhand, time, hitTargets: [], buffered: null };
}

/**
 * Ein Simulationsschritt. `request` ist nur im Schritt des Tastendrucks gesetzt. `canStart` sagt, ob
 * gerade ein Schlag beginnen darf (Ausdauer, Ausweichen); sonst bleibt der Wunsch kurz gemerkt.
 */
export function updateAttack(
  state: AttackState,
  request: AttackKind | null,
  config: AttackConfig,
  dt: number,
  canStart: (kind: AttackKind) => boolean = () => true,
): AttackState {
  let buffered = state.buffered && { kind: state.buffered.kind, left: state.buffered.left - dt };
  if (buffered && buffered.left <= EPSILON) buffered = null;
  if (request) buffered = { kind: request, left: config.bufferTime };

  if (state.phase === 'idle') {
    if (buffered && canStart(buffered.kind)) return start(buffered.kind, 0);
    return { ...createAttackState(), buffered };
  }

  let phase: AttackPhase = state.phase;
  let time = state.time + dt;
  const kind = state.kind as AttackKind;
  // Überschüssige Zeit geht in die nächste Phase, so hängt die Dauer nicht an der Schrittweite.
  while (phase !== 'idle' && time >= config[kind][phase] - EPSILON) {
    time -= config[kind][phase];
    phase = NEXT[phase];
  }
  if (phase === 'idle') {
    const backhand = kind === 'light' && buffered?.kind === 'light' && !state.backhand;
    return buffered && canStart(buffered.kind) ? start(buffered.kind, Math.max(time, 0), backhand) : { ...createAttackState(), buffered };
  }
  return { phase, kind, backhand: state.backhand, time: Math.max(time, 0), hitTargets: state.hitTargets, buffered };
}

/**
 * Meldet eine Berührung. `damage` ist 0, wenn gerade kein Trefferfenster offen ist
 * oder dieser Schlag das Ziel schon getroffen hat.
 */
export function registerHit(state: AttackState, targetId: string, config: AttackConfig): { state: AttackState; damage: number } {
  if (state.phase !== 'active' || !state.kind || state.hitTargets.includes(targetId)) return { state, damage: 0 };
  return { state: { ...state, hitTargets: [...state.hitTargets, targetId] }, damage: config[state.kind].damage };
}
