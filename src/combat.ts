/** Verbindet Kampfregeln, Eingabe, Sichtprüfung und Darstellung. */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { CombatConfig, LevelData } from './data';
import { createSightCheck } from './engine/sight';
import { registerHit } from './game/combat/attack';
import { restrictMove, dodgeDirection } from './game/combat/control';
import { createFighterState, updateFighter, type Flat, type FighterInput, type FighterState } from './game/combat/fighter';
import { damage, recover, type Health } from './game/combat/health';
import { inReach } from './game/combat/reach';
import type { MoveInput } from './game/movement';
import { turnTowards } from './game/math';
import { createWeaponView } from './view/WeaponView';

/** Höhe, aus der ein Schlag kommt, über den Füßen */
const STRIKE_HEIGHT = 1.2;
const FLASH_TIME = 0.15;
const FLASH = Color3.White();
const NO_FLASH = Color3.Black();

/** Eingabe des Kampfes vor der Bewegung: Tasten und Maus, ohne Sprung (der wird hier zum Ausweichen). */
export interface FightKeys {
  toggle: boolean;
  attackPressed: boolean;
  attackDown: boolean;
  blockDown: boolean;
}

export function createCombat(
  scene: Scene,
  playerRoot: TransformNode,
  dummies: LevelData['dummies'],
  meshes: AbstractMesh[],
  config: CombatConfig,
  turnSpeed: number,
) {
  let fighter: FighterState = createFighterState(config);
  const weapon = createWeaponView(scene, playerRoot, config);
  const clear = createSightCheck(scene);
  const from = new Vector3();
  const to = new Vector3();
  /** Eingabe des laufenden Schritts, zwischen restrict und update */
  let keys: FightKeys = { toggle: false, attackPressed: false, attackDown: false, blockDown: false };
  let dodge: Flat | null = null;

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

  return {
    get state() {
      return fighter;
    },
    get targets() {
      return targets.map(({ id, health }) => ({ id, hp: health.hp }));
    },
    /**
     * Vor der Bewegung: Kampfeingabe merken und die Bewegung nach dem Kampfzustand begrenzen.
     * Mit gezogener Waffe ist die Sprungtaste das Ausweichen.
     */
    restrict(move: MoveInput, keyState: FightKeys, onGround: boolean): MoveInput {
      keys = keyState;
      dodge = fighter.drawn && move.jump && onGround ? dodgeDirection(move) : null;
      return restrictMove(fighter, move, config);
    },
    /** Ein Simulationsschritt, nach der Bewegung. Gibt die neue Blickrichtung zurück. */
    update(feet: Vector3, facing: number, cameraYaw: number, onGround: boolean, dt: number): number {
      const input: FighterInput = { ...keys, dodge, onGround };
      fighter = updateFighter(fighter, input, config, dt);
      // Beim Ausholen dreht sich die Figur in Blickrichtung der Kamera.
      const next = fighter.attack.phase === 'windup' ? turnTowards(facing, cameraYaw, turnSpeed * dt) : facing;
      from.copyFrom(feet).y += STRIKE_HEIGHT;
      for (const target of targets) {
        target.health = recover(target.health, config.dummyHp, dt);
        target.flash = Math.max(target.flash - dt, 0);
        if (target.health.down > 0 || !inReach(feet, next, target, config.reach, config.halfAngle)) continue;
        to.set(target.position.x, target.position.y + target.height / 2, target.position.z);
        if (!clear(from, to)) continue;
        const hit = registerHit(fighter.attack, target.id, config);
        if (hit.damage === 0) continue;
        fighter = { ...fighter, attack: hit.state };
        target.health = damage(target.health, hit.damage, config.dummyDownTime);
        target.flash = FLASH_TIME;
      }
      return next;
    },
    /** Beim Pausieren: ein offener Tastendruck verfällt. */
    interrupt() {
      fighter = { ...fighter, press: { held: null }, blocking: false };
    },
    render(playerVisible: boolean) {
      weapon.update(fighter.drawn, fighter.attack, playerVisible);
      for (const target of targets) {
        target.material.emissiveColor = target.flash > 0 ? FLASH : NO_FLASH;
        // Am Boden: flach gedrückt, bis es wieder aufsteht.
        const squash = target.health.down > 0 ? 0.2 : 1;
        target.mesh.scaling.y = squash;
        target.mesh.position.y = target.position.y + (target.height * squash) / 2;
      }
    },
    status(): string {
      const parts = [fighter.drawn ? 'Waffe gezogen' : ''];
      if (fighter.drawn) parts.push(`Ausdauer ${Math.round(fighter.stamina.value)}`);
      if (fighter.blocking) parts.push('Block');
      for (const target of targets) {
        if (target.health.hp < config.dummyHp) parts.push(`Testziel ${target.health.hp}/${config.dummyHp}`);
      }
      return parts.filter(Boolean).join('  ·  ');
    },
  };
}
