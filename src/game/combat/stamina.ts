/** Ausdauer: Aktionen kosten, nach einer kurzen Pause kommt sie zurück. */
export interface Stamina {
  value: number;
  /** Restzeit in s, bis die Erholung beginnt */
  wait: number;
}

export interface StaminaConfig {
  max: number;
  light: number;
  heavy: number;
  thrust: number;
  spin: number;
  counter: number;
  dodge: number;
  /** Kosten je abgewehrtem Schadenspunkt */
  blockPerDamage: number;
  /** Erholung je Sekunde */
  regen: number;
  /** Anteil der Erholung, der beim Blocken bleibt */
  blockRegen: number;
  /** Pause nach jeder Aktion, in s */
  delay: number;
}

export function spend(stamina: Stamina, cost: number, config: StaminaConfig): Stamina {
  return { value: Math.max(stamina.value - cost, 0), wait: config.delay };
}

/** Ein Schritt Erholung. `rate` von 0 bis 1 bremst sie, etwa beim Blocken; mitten im Schlag ist sie 0. */
export function regenerate(stamina: Stamina, rate: number, config: Pick<StaminaConfig, 'max' | 'regen'>, dt: number): Stamina {
  if (rate <= 0) return stamina;
  // Überschüssige Zeit zählt schon als Erholung, damit die Schrittweite keine Rolle spielt.
  const rest = dt - stamina.wait;
  if (rest <= 0) return { value: stamina.value, wait: stamina.wait - dt };
  return { value: Math.min(stamina.value + config.regen * rate * rest, config.max), wait: 0 };
}
