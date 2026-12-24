/** Verbindet Kampfregeln, Eingabe, Sichtprüfung, das Tier und die Darstellung. */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { BeastData, CombatConfig, FeedbackConfig, LevelData, SoundCue } from './data';
import { createGroundProbe } from './engine/ground';
import { createSightCheck } from './engine/sight';
import { biteReach, createBeast, hurtBeast, keepGap, perceive, stunBeast, updateBeast, type BeastState } from './game/beast';
import { createBeastPose, hitBeastPose, updateBeastPose } from './game/beastPose';
import { registerHit, type AttackKind } from './game/combat/attack';
import type { Vec3 } from './game/math';
import { advanceMotion, dodgeDirection, faceTarget, restrictMove } from './game/combat/control';
import { canRetry, createFighterState, receiveHit, updateFighter, type Flat, type FighterInput, type FighterState, type HitResult } from './game/combat/fighter';
import { damage, recover, type Health } from './game/combat/health';
import { inReach, type HitTarget } from './game/combat/reach';
import type { MoveInput } from './game/movement';
import { createBeastView } from './view/BeastView';
import { createHitSparks, type SparkKind } from './view/hitSparks';
import { createSwingTrail } from './view/swingTrail';
import { createWeaponView } from './view/WeaponView';

/** Höhe, aus der ein Schlag kommt, über den Füßen */
const STRIKE_HEIGHT = 1.2;
const FLASH = Color3.White();
const NO_FLASH = Color3.Black();
const BEAST_NAME = 'Taubwolf';
const MESSAGE_TIME = 0.8;
const HINT = 'F Schlag  ·  Q Block  ·  V Stoß  ·  X Wirbel  ·  Leertaste Ausweichen';
const MESSAGES: Record<HitResult, string> = {
  ignored: '',
  dodged: 'Ausgewichen',
  parried: 'Parade! Jetzt zuschlagen',
  blocked: 'Geblockt',
  broken: 'Block gebrochen',
  hurt: 'Getroffen',
  down: 'Niedergeschlagen',
};

/** Eingabe des Kampfes vor der Bewegung: Tasten und Maus, ohne Sprung (der wird hier zum Ausweichen). */
export type FightKeys = Omit<FighterInput, 'dodge' | 'onGround'>;
const NO_KEYS: FightKeys = { toggle: false, attackPressed: false, attackDown: false, special: null, blockDown: false };

/** Was ein Schritt über die Figur braucht, nach der Bewegung. */
export interface CombatStep {
  feet: Vector3;
  facing: number;
  onGround: boolean;
  /** Geschwindigkeit in der Ebene, m/s */
  speed: number;
  dt: number;
}

export function createCombat(
  scene: Scene,
  attachWeapon: (node: TransformNode) => void,
  dummies: LevelData['dummies'],
  meshes: AbstractMesh[],
  config: CombatConfig,
  beastData: BeastData,
  player: { radius: number; height: number },
  feedback: FeedbackConfig,
  /** Kamera-Ruck in m, `hurt`: der Treffer hat Leben gekostet */
  onImpact: (shake: number, hurt: boolean) => void,
  onSound: (cue: SoundCue) => void,
  /** Ohne Waffe gibt es weder Schlag noch Block */
  armed: () => boolean,
) {
  let fighter: FighterState = createFighterState(config);
  const weapon = createWeaponView(scene, attachWeapon);
  const trail = createSwingTrail(scene, weapon.node, feedback.trailTime);
  const sparks = createHitSparks(scene, feedback);
  /** Restzeit, in der das Spiel nach einem Treffer stillsteht */
  let stop = 0;
  const clear = createSightCheck(scene);
  const ground = createGroundProbe(scene);
  const from = new Vector3();
  const to = new Vector3();
  /** Eingabe des laufenden Schritts, zwischen restrict und update */
  let keys = NO_KEYS;
  let dodge: Flat | null = null;
  let message = { text: '', left: 0 };

  const targets = dummies.map((dummy) => {
    const mesh = meshes.find((candidate) => candidate.name === dummy.id);
    if (!mesh) throw new Error(`Testziel ohne Mesh: ${dummy.id}`);
    // Eigene Kopie, damit das Aufblitzen nichts anderes mitfärbt.
    const material = (mesh.material as StandardMaterial).clone(`${dummy.id}_hit`);
    mesh.material = material;
    const position = { x: dummy.position[0], y: dummy.position[1], z: dummy.position[2] };
    const health: Health = { hp: config.dummyHp, down: 0 };
    return { id: dummy.id, position, radius: dummy.radius, height: dummy.height, mesh, material, health, flash: 0 };
  });

  // Das Tier: ein Schlag pro Angriff, Treffer nur über Sicht und Reichweite.
  const beastConfig = beastData;
  const beastView = createBeastView(scene, 'taubwolf', feedback);
  let beastPose = createBeastPose();
  const newBeast = () => createBeast({ x: beastData.spawn.position[0], z: beastData.spawn.position[2] }, beastData.spawn.yaw, beastConfig);
  let beast: BeastState = newBeast();
  let beastY = beastData.spawn.position[1];
  let beastFlash = 0;
  const beastId = 'taubwolf';
  const sightAt = (a: Vector3, b: Vector3) => clear(a, b);
  const at = (p: Flat, y: number) => new Vector3(p.x, y, p.z);
  const sightFrom = (a: Vec3, b: Vec3) => clear(new Vector3(a.x, a.y, a.z), new Vector3(b.x, b.y, b.z));

  /** Stillstand, Ruck und Funken am Trefferpunkt. `from` schlägt, `to` wird getroffen. */
  function impact(kind: AttackKind | 'parried' | 'blocked' | 'hurt', source: Flat, target: Flat, point: Vector3): Flat {
    const length = Math.max(Math.hypot(target.x - source.x, target.z - source.z), 0.01);
    const push = { x: (target.x - source.x) / length, z: (target.z - source.z) / length };
    const spark: SparkKind = kind === 'parried' || kind === 'blocked' || kind === 'hurt' ? kind : 'hit';
    sparks.burst(point, push, spark);
    onSound(spark);
    stop = Math.max(stop, feedback[kind].stop);
    onImpact(feedback[kind].shake, kind === 'hurt');
    return push;
  }

  /** Trifft der laufende Schlag dieses Ziel? */
  function strikes(feet: Vec3, facing: number, target: HitTarget): boolean {
    const { kind, phase } = fighter.attack;
    return phase === 'active' && kind !== null && inReach(feet, facing, target, config[kind].reach, config[kind].halfAngle);
  }

  /** Das Tier denkt, bewegt sich und schlägt zu. Trifft ein Schlag, nimmt die Figur Schaden. */
  function stepBeast(feet: Vector3, speed: number, facing: number, dt: number): void {
    // Ein erschlagenes Tier bleibt liegen, es steht nicht wieder auf.
    if (beast.phase === 'down') {
      beast = { ...beast, time: beast.time + dt };
      beastPose = updateBeastPose(beastPose, beast, 0, Math.hypot(feet.x - beast.x, feet.z - beast.z), beastConfig, feedback, dt);
      return;
    }
    // Wer am Boden liegt, ist keine Beute mehr: Das Tier lässt ab und kehrt zurück.
    const sees = fighter.fallen === null && perceive(beast, feet, speed, beastConfig, sightFrom);
    const free = (a: Flat, b: Flat) => sightAt(at(a, beastY + 0.4), at(b, beastY + 0.4));
    const step = updateBeast(beast, sees, { x: feet.x, z: feet.z }, beastConfig, dt, free);
    const before = beast;
    beast = keepGap(step.state, feet, beastConfig.bodyGap, free);
    if (beast.phase !== before.phase) {
      if (beast.phase === 'warn') onSound('growl');
      else if (beast.phase === 'windup') onSound('snarl');
      else if (beast.phase === 'strike') onSound('snap');
    }
    const gap = Math.hypot(feet.x - beast.x, feet.z - beast.z);
    // Vom Aufstehen am Ursprung bleibt kein Laufschritt übrig.
    const moved = before.phase === 'down' ? 0 : Math.hypot(beast.x - before.x, beast.z - before.z) / dt;
    beastPose = updateBeastPose(beastPose, beast, moved, gap, beastConfig, feedback, dt);
    if (!step.struck) return;
    // Der Schlag trifft, wenn der Spieler vorn steht und die Sicht frei ist.
    const beastFeet = new Vector3(beast.x, beastY, beast.z);
    const target = { position: feet, radius: player.radius, height: player.height };
    const reachesPlayer = inReach(beastFeet, beast.facing, target, biteReach(beastConfig), beastConfig.attackHalfAngle);
    if (!reachesPlayer || !sightAt(at(beast, beastY + 0.8), new Vector3(feet.x, feet.y + 1.2, feet.z))) return;
    const result = receiveHit(fighter, beastConfig.damage, beastFeet, feet, facing, config);
    fighter = result.state;
    message = { text: MESSAGES[result.result], left: MESSAGE_TIME };
    if (result.result === 'ignored' || result.result === 'dodged') return;
    const kind = result.result === 'blocked' || result.result === 'parried' ? result.result : 'hurt';
    if (kind === 'parried') beast = stunBeast(beast, beastConfig);
    // Zwischen beiden, nahe an der Figur.
    const point = new Vector3(feet.x + (beast.x - feet.x) * 0.25, feet.y + STRIKE_HEIGHT, feet.z + (beast.z - feet.z) * 0.25);
    impact(kind, beast, feet, point);
  }

  return {
    get state() {
      return fighter;
    },
    get beast() {
      return beast;
    },
    get targets() {
      return targets.map(({ id, health }) => ({ id, hp: health.hp }));
    },
    /**
     * Vor der Bewegung: Kampfeingabe merken und die Bewegung nach dem Kampfzustand begrenzen.
     * Mit gezogener Waffe ist die Sprungtaste das Ausweichen.
     */
    restrict(move: MoveInput, keyState: FightKeys, onGround: boolean, feet: Vec3, facing: number): MoveInput {
      keys = armed() ? keyState : NO_KEYS;
      dodge = fighter.drawn && move.jump && onGround ? dodgeDirection(move) : null;
      const target = beast.phase === 'down' ? null : { x: beast.x, y: beastY, z: beast.z };
      const face = faceTarget(fighter, move, config, feet, target, beastConfig.hurtRadius);
      const advance = advanceMotion(fighter, config, facing, feet, target, beastConfig.bodyGap + 0.2);
      return { ...restrictMove(fighter, move, config, advance), face };
    },
    /** Ein Simulationsschritt, nach der Bewegung. */
    update(step: CombatStep): void {
      const { feet, facing, dt, onGround } = step;
      const input: FighterInput = { ...keys, dodge, onGround };
      const earlier = fighter;
      fighter = updateFighter(fighter, input, config, dt);
      if (fighter.attack.phase === 'active' && earlier.attack.phase !== 'active') {
        onSound(fighter.attack.kind === 'thrust' || fighter.attack.kind === 'spin' ? 'special' : 'swing');
      }
      if (fighter.dodge && !earlier.dodge) onSound('dodge');
      from.copyFrom(feet).y += STRIKE_HEIGHT;
      for (const target of targets) {
        target.health = recover(target.health, config.dummyHp, dt);
        target.flash = Math.max(target.flash - dt, 0);
        if (target.health.down > 0 || !strikes(feet, facing, target)) continue;
        to.set(target.position.x, target.position.y + target.height / 2, target.position.z);
        if (!clear(from, to)) continue;
        const hit = registerHit(fighter.attack, target.id, config);
        if (hit.damage === 0) continue;
        fighter = { ...fighter, attack: hit.state };
        target.health = damage(target.health, hit.damage, config.dummyDownTime);
        target.flash = feedback.flashTime;
        impact(fighter.attack.kind ?? 'light', feet, target.position, new Vector3(target.position.x, from.y, target.position.z));
      }

      beastFlash = Math.max(beastFlash - dt, 0);
      beastY = ground(beast.x, beast.z, beastY) ?? beastY;
      stepBeast(feet, step.speed, facing, dt);
      if (fighter.fallen !== null && earlier.fallen === null) onSound('fall');
      message = { ...message, left: Math.max(message.left - dt, 0) };

      if (beast.phase !== 'down') {
        const beastTarget = { position: { x: beast.x, y: beastY, z: beast.z }, radius: beastConfig.hurtRadius, height: beastConfig.height };
        if (strikes(feet, facing, beastTarget)) {
          to.set(beast.x, beastY + beastConfig.height / 2, beast.z);
          if (clear(from, to)) {
            const hit = registerHit(fighter.attack, beastId, config);
            if (hit.damage > 0) {
              fighter = { ...fighter, attack: hit.state };
              const after = hurtBeast(beast, hit.damage);
              beast = after.state;
              const kind = fighter.attack.kind ?? 'light';
              if (config[kind].stuns) beast = stunBeast(beast, beastConfig);
              if (after.killed) onSound('yelp');
              beastFlash = feedback.flashTime;
              const point = new Vector3(beast.x + (feet.x - beast.x) * 0.3, beastY + 0.75, beast.z + (feet.z - beast.z) * 0.3);
              beastPose = hitBeastPose(beastPose, impact(kind, feet, beast, point), kind === 'light' ? 1 : 1.6);
            }
          }
        }
      }
    },
    /** Meshes, die einen Schatten werfen */
    casters: beastView.meshes,
    /** Steht das Spiel gerade nach einem Treffer still? Verbraucht die Restzeit. */
    frozen(dt: number): boolean {
      if (stop <= 0) return false;
      stop -= dt;
      return true;
    },
    /** Leben und Ausdauer, sobald die Waffe gezogen ist oder Leben fehlt */
    get vitals() {
      if (fighter.fallen !== null || (!fighter.drawn && fighter.hp >= config.playerHp)) return null;
      return { hp: fighter.hp, maxHp: config.playerHp, stamina: fighter.stamina.value, maxStamina: config.stamina.max };
    },
    /** Leiste über dem Tier, solange es die Figur bemerkt hat oder verletzt ist */
    get enemy() {
      const calm = beast.phase === 'rest' || beast.phase === 'return';
      if (calm && beast.hp >= beastConfig.hp) return null;
      if (beast.phase === 'down' && beast.time > 1) return null;
      const head = new Vector3(beast.x, beastY + beastConfig.height + 0.35, beast.z);
      return { name: BEAST_NAME, hp: beast.hp, maxHp: beastConfig.hp, head, alert: beast.phase === 'windup' };
    },
    get defeated() {
      return fighter.fallen !== null;
    },
    /** Darf die Eingabe jetzt den Neustart auslösen? */
    get canRetry() {
      return canRetry(fighter, config);
    },
    /** Lebenspunkte und ob das Tier noch lebt, für den Spielstand */
    get snapshot() {
      return { hp: fighter.hp, beastAlive: beast.phase !== 'down' };
    },
    /** Das Tier hat die Figur bemerkt: jetzt wird nicht gespeichert. */
    get engaged() {
      return fighter.fallen !== null || (beast.phase !== 'down' && beast.phase !== 'rest' && beast.phase !== 'return');
    },
    /** Neuer Versuch: Figur, Tier und Testziele wie am Anfang oder wie im Spielstand, nichts vom alten Kampf bleibt. */
    restart(saved?: { hp: number; beastAlive: boolean }) {
      fighter = createFighterState(config);
      if (saved) fighter = { ...fighter, hp: Math.min(saved.hp, config.playerHp) };
      keys = NO_KEYS;
      dodge = null;
      message = { text: '', left: 0 };
      beast = newBeast();
      // Zeit weit nach dem Sturz: Er liegt schon, die Leiste ist fort.
      if (saved && !saved.beastAlive) beast = { ...beast, hp: 0, phase: 'down', time: 60 };
      beastY = beastData.spawn.position[1];
      beastFlash = 0;
      beastPose = createBeastPose();
      stop = 0;
      trail.clear();
      for (const target of targets) {
        target.health = { hp: config.dummyHp, down: 0 };
        target.flash = 0;
      }
    },
    /** Beim Pausieren: ein offener Tastendruck verfällt. */
    interrupt() {
      fighter = { ...fighter, press: { held: null }, blocking: false };
    },
    render(playerVisible: boolean, frameSeconds: number) {
      weapon.update(fighter.drawn && playerVisible);
      trail.update(fighter.attack.phase === 'active' && playerVisible, frameSeconds);
      sparks.update(frameSeconds);
      // Beim Drohen glimmt das Fell, beim Ausholen wird es bis zum Biss heller.
      const warn = beast.phase === 'windup' ? 0.35 + 0.65 * (beast.time / beastConfig.windup) : beast.phase === 'warn' ? 0.2 : 0;
      beastView.update(beast, beastPose, beastY, beastFlash > 0, warn);
      for (const target of targets) {
        target.material.emissiveColor = target.flash > 0 ? FLASH : NO_FLASH;
        // Am Boden: flach gedrückt, bis es wieder aufsteht.
        const squash = target.health.down > 0 ? 0.2 : 1;
        target.mesh.scaling.y = squash;
        target.mesh.position.y = target.position.y + (target.height * squash) / 2;
      }
    },
    status(): string {
      if (fighter.fallen !== null) return '';
      const parts: string[] = [];
      if (beast.phase === 'warn') parts.push(armed() ? HINT : 'Keine Waffe! Bleib aus seinem Blick.');
      if (fighter.blocking) parts.push('Block');
      if (message.left > 0 && message.text) parts.push(message.text);
      for (const target of targets) {
        if (target.health.hp < config.dummyHp) parts.push(`Testziel ${target.health.hp}/${config.dummyHp}`);
      }
      return parts.join('  ·  ');
    },
  };
}
