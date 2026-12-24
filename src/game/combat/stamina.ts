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
  dodge: number;
  /** Kosten je abgewehrtem Schadenspunkt */
  blockPerDamage: number;
  /** Erholung je Sekunde */
  regen: number;
  /** Pause nach jeder Aktion, in s */
  delay: number;
}

export function spend(stamina: Stamina, cost: number, config: StaminaConfig): Stamina {
  return { value: Math.max(stamina.value - cost, 0), wait: config.delay };
}

/** Ein Schritt Erholung. `held` hält sie an, etwa beim Blocken oder mitten im Schlag. */
export function regenerate(stamina: Stamina, held: boolean, config: StaminaConfig, dt: number): Stamina {
  if (held) return stamina;
  // Überschüssige Zeit zählt schon als Erholung, damit die Schrittweite keine Rolle spielt.
  const rest = dt - stamina.wait;
  if (rest <= 0) return { value: stamina.value, wait: stamina.wait - dt };
  return { value: Math.min(stamina.value + config.regen * rest, config.max), wait: 0 };
}
