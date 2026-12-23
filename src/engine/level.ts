import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import type { Scene } from '@babylonjs/core/scene';
import type { LevelBox, LevelData } from '../data';
import { COLLISION } from './collision';

const RAMP_THICKNESS = 0.4;

/** Lage eines Quaders; Rampen steigen von `start` aus in Richtung -Z an. */
export function boxTransform(box: LevelBox): { position: Vector3; size: Vector3; tilt: number } {
  if ('size' in box) {
    return { position: Vector3.FromArray(box.position), size: Vector3.FromArray(box.size), tilt: 0 };
  }
  const { start, angle, length, width } = box.ramp;
  const tilt = (angle * Math.PI) / 180;
  const half = length / 2;
  const depth = RAMP_THICKNESS / 2;
  return {
    position: new Vector3(
      start[0],
      start[1] + Math.sin(tilt) * half - Math.cos(tilt) * depth,
      start[2] - Math.cos(tilt) * half - Math.sin(tilt) * depth,
    ),
    size: new Vector3(width, RAMP_THICKNESS, length),
    tilt,
  };
}

function material(scene: Scene, color: string): StandardMaterial {
  const existing = scene.getMaterialByName(color);
  if (existing instanceof StandardMaterial) return existing;
  const created = new StandardMaterial(color, scene);
  created.diffuseColor = Color3.FromHexString(color);
  created.specularColor = Color3.Black();
  return created;
}

/** Baut sichtbare Meshes samt unbewegten Kollisionskörpern. */
export function buildLevel(scene: Scene, level: LevelData): AbstractMesh[] {
  const boxes = level.boxes.map((box) => {
    const { position, size, tilt } = boxTransform(box);
    const mesh = CreateBox(box.id, { width: size.x, height: size.y, depth: size.z }, scene);
    mesh.position.copyFrom(position);
    mesh.rotation.x = tilt;
    mesh.material = material(scene, box.color);
    mesh.computeWorldMatrix(true);
    const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0 }, scene);
    aggregate.shape.filterMembershipMask = COLLISION.world;
    return mesh;
  });

  const dummies = level.dummies.map((dummy) => {
    const mesh = CreateCapsule(dummy.id, { radius: dummy.radius, height: dummy.height }, scene);
    mesh.position.set(dummy.position[0], dummy.position[1] + dummy.height / 2, dummy.position[2]);
    mesh.material = material(scene, dummy.color);
    mesh.metadata = { id: dummy.id };
    mesh.computeWorldMatrix(true);
    const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.CAPSULE, { mass: 0 }, scene);
    aggregate.shape.filterMembershipMask = COLLISION.actor;
    return mesh;
  });

  return [...boxes, ...dummies];
}
