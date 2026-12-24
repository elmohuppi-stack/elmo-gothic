import { describe, expect, it } from 'vitest';
import { animationConfig, ausschnittWorld, beastData, combatConfig as config, combatPoseConfig, playerConfig } from '../src/data';
import { updateMovement, createMovementState, type Ground, type MoveInput } from '../src/game/movement';
import { canRetry, createFighterState, receiveHit, updateFighter, type FighterInput, type FighterState } from '../src/game/combat/fighter';
import { advanceMotion, dodgeDirection, faceTarget, restrictMove } from '../src/game/combat/control';
import { regenerate, spend } from '../src/game/combat/stamina';
import { updateAnimation, createAnimationState, strideOf, type Motion } from '../src/game/animation';

const DT = 1 / 60;
const quiet: FighterInput = { toggle: false, attackPressed: false, attackDown: false, special: null, blockDown: false, dodge: null, onGround: true };
const ahead = { x: 0, y: 0, z: 0 };
const front = { x: 0, y: 0, z: -2 };
const behind = { x: 0, y: 0, z: 2 };
const drawn = () => updateFighter(createFighterState(config), { ...quiet, toggle: true }, config, DT);
const run = (state: FighterState, input: Partial<FighterInput>, seconds: number) => {
  let next = state;
  for (let i = 0; i < Math.round(seconds / DT); i++) next = updateFighter(next, { ...quiet, ...input }, config, DT);
  return next;
};

describe('Ausdauer', () => {
  it('sinkt beim Schlag und kommt nach einer Pause zurück', () => {
    let state = run(drawn(), { attackPressed: true }, DT);
    expect(state.stamina.value).toBeCloseTo(config.stamina.max - config.stamina.light);
    state = run(state, {}, config.stamina.delay + 0.001);
    const before = state.stamina.value;
    state = run(state, {}, 1);
    expect(state.stamina.value).toBeGreaterThan(before);
  });

  it('erholt sich beim Blocken nur langsam', () => {
    const state = run(drawn(), { blockDown: true }, 2);
    expect(state.stamina.value).toBe(config.stamina.max);
    const tired = { ...state, stamina: { value: 40, wait: 0 } };
    expect(run(tired, { blockDown: true }, 1).stamina.value).toBeCloseTo(40 + config.stamina.regen * config.stamina.blockRegen);
  });

  it('erlaubt keinen Schlag ohne Ausdauer', () => {
    const empty = { ...drawn(), stamina: { value: 5, wait: 0 } };
    const state = run(empty, { attackPressed: true }, DT);
    expect(state.attack.phase).toBe('idle');
    expect(state.attack.buffered?.kind).toBe('light');
  });

  it('regeneriert nie über das Maximum', () => {
    const next = regenerate({ value: config.stamina.max - 0.01, wait: 0 }, 1, config.stamina, 1);
    expect(next.value).toBe(config.stamina.max);
    expect(spend({ value: 3, wait: 0 }, 10, config.stamina).value).toBe(0);
  });
});

describe('Block', () => {
  it('zieht die Waffe von selbst, ein Schlag im selben Schritt geht vor', () => {
    expect(run(createFighterState(config), { blockDown: true }, DT)).toMatchObject({ drawn: true, blocking: true });
    expect(run(drawn(), { blockDown: true }, DT).blocking).toBe(true);
    const swinging = run(drawn(), { attackPressed: true, blockDown: true }, DT);
    expect(swinging.blocking).toBe(false);
  });

  it('fängt Treffer von vorn ab und kostet Ausdauer', () => {
    const guard = run(drawn(), { blockDown: true }, 0.5);
    const { state, result } = receiveHit(guard, 10, front, ahead, 0, config);
    expect(result).toBe('blocked');
    expect(state.hp).toBe(config.playerHp);
    expect(state.stamina.value).toBeCloseTo(config.stamina.max - 10 * config.stamina.blockPerDamage);
  });

  it('schützt nicht von hinten', () => {
    const guard = run(drawn(), { blockDown: true }, DT);
    const { state, result } = receiveHit(guard, 10, behind, ahead, 0, config);
    expect(result).toBe('hurt');
    expect(state.hp).toBe(config.playerHp - 10);
  });

  it('bricht bei leerer Ausdauer, der Schlag geht durch', () => {
    const guard = { ...run(drawn(), { blockDown: true }, 0.5), stamina: { value: 0, wait: 0 } };
    const { state, result } = receiveHit(guard, 10, front, ahead, 0, config);
    expect(result).toBe('broken');
    expect(state.hp).toBe(config.playerHp - 10);
    expect(state.stagger).not.toBeNull();
  });

  it('fängt mit wenig Ausdauer einen Teil ab', () => {
    const guard = { ...run(drawn(), { blockDown: true }, 0.5), stamina: { value: 4, wait: 0 } };
    const { state } = receiveHit(guard, 10, front, ahead, 0, config);
    expect(state.hp).toBeCloseTo(config.playerHp - 10 + 4 / config.stamina.blockPerDamage);
  });

  it('bricht das eigene Ausholen und das Erholen ab, nicht aber den Hieb', () => {
    const { windup, active } = config.light;
    const swing = run(drawn(), { attackPressed: true }, DT);
    expect(run(swing, { blockDown: true }, DT).blocking).toBe(true);
    expect(run(run(swing, {}, windup), { blockDown: true }, DT).attack.phase).toBe('active');
    expect(run(run(swing, {}, windup + active), { blockDown: true }, DT).blocking).toBe(true);
  });

  it('ist im letzten Moment eine Parade, Hämmern auf die Taste nicht', () => {
    const fresh = run(drawn(), { blockDown: true }, DT);
    const { state, result } = receiveHit(fresh, 10, front, ahead, 0, config);
    expect(result).toBe('parried');
    expect(state.stamina.value).toBe(config.stamina.max);
    const again = run(run(run(fresh, { blockDown: true }, 0.1), {}, 0.1), { blockDown: true }, DT);
    expect(receiveHit(again, 10, front, ahead, 0, config).result).toBe('blocked');
  });

  it('macht den nächsten Schlag zum Konter, aber nur kurz', () => {
    const { state } = receiveHit(run(drawn(), { blockDown: true }, 0.5), 10, front, ahead, 0, config);
    expect(run(state, { attackPressed: true }, DT).attack.kind).toBe('counter');
    expect(run(run(state, {}, config.counterTime + DT), { attackPressed: true }, DT).attack.kind).toBe('light');
  });

  it('dreht sich zum Gegner, auch wenn die Kamera woanders hinschaut', () => {
    const guard = run(drawn(), { blockDown: true }, DT);
    const move: MoveInput = { forward: 0, right: 0, sprint: false, walk: false, jump: false, cameraYaw: 0 };
    let state = createMovementState(0);
    const ground: Ground = { state: 'ground', normal: { x: 0, y: 1, z: 0 }, step: false };
    for (let i = 0; i < 20; i++) {
      const face = faceTarget(guard, move, config, ahead, behind, 0.9);
      state = updateMovement(state, { ...restrictMove(guard, move, config), face }, ground, playerConfig, DT);
    }
    expect(receiveHit(guard, 10, behind, ahead, state.facing, config).result).not.toBe('hurt');
  });
});

describe('Spezialattacken', () => {
  it('laufen ab, kosten Ausdauer und fehlen ohne sie', () => {
    for (const special of ['thrust', 'spin'] as const) {
      const state = run(drawn(), { special }, DT);
      expect(state.attack.kind).toBe(special);
      expect(state.stamina.value).toBeCloseTo(config.stamina.max - config.stamina[special]);
      expect(run({ ...drawn(), stamina: { value: 5, wait: 0 } }, { special }, DT).attack.phase).toBe('idle');
    }
  });

  it('der Stoß trägt nach vorn und hält vor dem Gegner an', () => {
    const state = run(run(drawn(), { special: 'thrust' }, DT), {}, config.thrust.windup);
    expect(state.attack.phase).toBe('active');
    expect(advanceMotion(state, config, 0, ahead, { x: 0, y: 0, z: -3 }, 1.35)?.z).toBeCloseTo(-config.thrust.advance);
    expect(advanceMotion(state, config, 0, ahead, { x: 0, y: 0, z: -1.2 }, 1.35)?.z).toBeCloseTo(0);
  });
});

describe('Ausweichen', () => {
  const dodgeNow = (state: FighterState, direction = { x: 0, z: -1 }) =>
    updateFighter(state, { ...quiet, dodge: direction }, config, DT);

  it('startet nur mit gezogener Waffe, am Boden und ohne Schlag', () => {
    expect(updateFighter(createFighterState(config), { ...quiet, dodge: { x: 0, z: -1 } }, config, DT).dodge).toBeNull();
    expect(dodgeNow(drawn()).dodge).not.toBeNull();
    expect(updateFighter(drawn(), { ...quiet, dodge: { x: 0, z: -1 }, onGround: false }, config, DT).dodge).toBeNull();
  });

  it('ist ein kurzer Schutz vor Treffern', () => {
    const dodging = dodgeNow(drawn());
    expect(receiveHit(dodging, 10, front, ahead, 0, config).result).toBe('dodged');
    const late = run(dodging, {}, config.dodge.safe + DT);
    expect(receiveHit(late, 10, front, ahead, 0, config).result).toBe('hurt');
  });

  it('kostet Ausdauer und endet nach Dauer und Erholung', () => {
    const dodging = dodgeNow(drawn());
    expect(dodging.stamina.value).toBeCloseTo(config.stamina.max - config.stamina.dodge);
    expect(run(dodging, {}, config.dodge.time + config.dodge.recover + 0.05).dodge).toBeNull();
  });

  it('zählt ohne Richtungstaste nach hinten', () => {
    const back = dodgeDirection({ forward: 0, right: 0, sprint: false, walk: false, jump: true, cameraYaw: 0 });
    expect(back.z).toBeCloseTo(1);
    const left = dodgeDirection({ forward: 0, right: -1, sprint: false, walk: false, jump: true, cameraYaw: 0 });
    expect(left.x).toBeCloseTo(-1);
  });
});

describe('Trefferreaktion', () => {
  it('wirft die Figur vom Angreifer weg und hält sie kurz an', () => {
    const { state, result } = receiveHit(drawn(), 10, front, ahead, 0, config);
    expect(result).toBe('hurt');
    expect(state.stagger?.push.z).toBeGreaterThan(0);
    const staggered = restrictMove(state, { forward: 1, right: 0, sprint: false, walk: false, jump: false, cameraYaw: 0 }, config);
    expect(staggered.push?.z).toBeGreaterThan(0);
    expect(run(state, {}, config.stagger.time + DT).stagger).toBeNull();
  });

});

describe('Niederlage', () => {
  const fallen = () => receiveHit(drawn(), 999, front, ahead, 0, config);

  it('beginnt bei null Lebenspunkten und endet nicht von selbst', () => {
    const { state, result } = fallen();
    expect(result).toBe('down');
    expect(state.hp).toBe(0);
    const later = run(state, {}, 30);
    expect(later.hp).toBe(0);
    expect(later.fallen).toBeCloseTo(30);
  });

  it('nimmt weder Treffer noch Eingaben an', () => {
    const { state } = fallen();
    expect(receiveHit(state, 10, front, ahead, 0, config)).toEqual({ state, result: 'ignored' });
    const pushed = run(state, { toggle: true, attackPressed: true, attackDown: true, blockDown: true, dodge: { x: 1, z: 0 } }, 1);
    expect(pushed).toMatchObject({ drawn: true, blocking: false, dodge: null, dodgeWish: null, stagger: null });
    expect(pushed.attack).toMatchObject({ phase: 'idle', buffered: null });
    const move = restrictMove(state, { forward: 1, right: 1, sprint: true, walk: false, jump: true, cameraYaw: 0 }, config);
    expect(move).toMatchObject({ forward: 0, right: 0, jump: false });
  });

  it('bricht einen laufenden Schlag, Block und Ausweichschritt ab', () => {
    for (const input of [{ attackPressed: true }, { blockDown: true }]) {
      const { state } = receiveHit(run(drawn(), input, DT), 999, behind, ahead, 0, config);
      expect(state).toMatchObject({ blocking: false, attack: { phase: 'idle' }, dodge: null });
    }
  });

  it('erlaubt den Neustart erst nach dem Sturz, dann jederzeit', () => {
    expect(canRetry(drawn(), config)).toBe(false);
    const { state } = fallen();
    expect(canRetry(state, config)).toBe(false);
    expect(canRetry(run(state, {}, config.retryDelay - 0.1), config)).toBe(false);
    expect(canRetry(run(state, {}, config.retryDelay + DT), config)).toBe(true);
    expect(canRetry(run(state, {}, 600), config)).toBe(true);
  });

  it('zeigt den ganzen Sturz, bevor der Neustart möglich ist', () => {
    expect(combatPoseConfig.fallTime).toBeLessThan(config.retryDelay);
  });
});

describe('Startpunkt', () => {
  it('liegt außerhalb der Sicht des Tiers, auch wenn man rennt', () => {
    const spawn = ausschnittWorld.markers.find((marker) => marker.id === 'marker_spawn_01')?.position ?? [0, 0, 0];
    const distance = Math.hypot(spawn[0] - beastData.spawn.position[0], spawn[2] - beastData.spawn.position[2]);
    expect(distance).toBeGreaterThan(beastData.sight + beastData.movingSight);
  });
});

describe('Bewegung in Kampfhaltung', () => {
  const ground: Ground = { state: 'ground', normal: { x: 0, y: 1, z: 0 }, step: false };
  const idle: MoveInput = { forward: 0, right: 0, sprint: false, walk: false, jump: false, cameraYaw: 0 };
  const settle = (input: Partial<MoveInput>) => {
    let state = createMovementState(0);
    for (let i = 0; i < 60; i++) state = updateMovement(state, { ...idle, ...input }, ground, { ...playerConfig, stanceSpeed: 2.8 }, DT);
    return state;
  };

  it('geht seitwärts ohne sich zu drehen und langsamer', () => {
    const state = settle({ right: 1, stance: true });
    expect(Math.abs(state.velocity.x)).toBeCloseTo(2.8);
    expect(state.facing).toBeCloseTo(0);
  });

  it('läuft ohne Kampfhaltung wie vorher', () => {
    expect(settle({ forward: 1 }).velocity.z).toBeCloseTo(-playerConfig.runSpeed);
  });

  it('sprintet nach vorn, wenn man den Blick verlässt', () => {
    expect(settle({ forward: 1, sprint: true, stance: true }).velocity.z).toBeCloseTo(-playerConfig.sprintSpeed);
  });
});

describe('Gehrichtung der Beine', () => {
  it('zerlegt die Richtung in Schritte vor oder zurück', () => {
    expect(strideOf(0)).toEqual({ backwards: false, twist: 0 });
    expect(strideOf(Math.PI / 2).backwards).toBe(false);
    expect(strideOf(Math.PI).backwards).toBe(true);
    expect(strideOf(Math.PI).twist).toBe(0);
    expect(Math.abs(strideOf(Math.PI / 2).twist)).toBeLessThanOrEqual(Math.PI / 3);
  });

  it('zeigt rückwärts einen anderen Schritt, ohne den Takt zu brechen', () => {
    let state = createAnimationState();
    const motion: Motion = { speed: 1.5, verticalSpeed: 0, onGround: true, heading: Math.PI };
    for (let i = 0; i < 60; i++) state = updateAnimation(state, motion, playerConfig, animationConfig, DT);
    expect(state.backwards).toBe(true);
    expect(state.weights.walk).toBeGreaterThan(0);
  });
});

describe('Selbstheilung', () => {
  const hurt = () => receiveHit(drawn(), 40, front, ahead, 0, config).state;

  it('beginnt erst eine Weile nach dem letzten Treffer und heilt langsam', () => {
    const waiting = run(hurt(), {}, config.heal.delay - 0.1);
    expect(waiting.hp).toBe(config.playerHp - 40);
    const healing = run(waiting, {}, 2.1);
    expect(healing.hp).toBeCloseTo(config.playerHp - 40 + 2 * config.heal.regen);
  });

  it('wartet nach neuem Schaden von vorn', () => {
    const again = receiveHit(run(hurt(), {}, config.heal.delay + 1), 10, front, ahead, 0, config).state;
    expect(run(again, {}, config.heal.delay - 0.1).hp).toBe(again.hp);
  });

  it('geht auch mit weggesteckter Waffe und endet beim Höchstwert', () => {
    const away = run(run(hurt(), {}, 1), { toggle: true }, DT);
    expect(away.drawn).toBe(false);
    expect(run(away, {}, 60).hp).toBe(config.playerHp);
  });

  it('weckt keine besiegte Figur', () => {
    const down = receiveHit(drawn(), 999, front, ahead, 0, config).state;
    expect(run(down, {}, 60).hp).toBe(0);
  });
});
