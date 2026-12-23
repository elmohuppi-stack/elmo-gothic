/** Lebenspunkte eines Testziels: am Ende liegt es kurz und steht wieder auf. */
export interface Health {
  hp: number;
  /** Restzeit am Boden in s, 0 wenn es steht */
  down: number;
}

export function damage(health: Health, amount: number, downTime: number): Health {
  if (health.down > 0) return health;
  const hp = Math.max(health.hp - amount, 0);
  return { hp, down: hp === 0 ? downTime : 0 };
}

export function recover(health: Health, maxHp: number, dt: number): Health {
  if (health.down <= 0) return health;
  const down = health.down - dt;
  return down > 0 ? { hp: health.hp, down } : { hp: maxHp, down: 0 };
}
