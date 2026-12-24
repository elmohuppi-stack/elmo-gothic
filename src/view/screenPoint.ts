import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

const MARGIN = 60;

/** Stelle eines Punkts im Bild in CSS-Pixeln, am Rand festgehalten. Null, wenn er hinter der Kamera liegt. */
export function screenPoint(scene: Scene, camera: Camera, point: Vector3, canvas: HTMLElement): { x: number; y: number } | null {
  const view = camera.getViewMatrix(true);
  // Im rechtshändigen Raum schaut die Kamera entlang -Z.
  const depth = Vector3.TransformCoordinates(point, view).z * (scene.useRightHandedSystem ? -1 : 1);
  if (depth <= camera.minZ) return null;
  const clip = Vector3.TransformCoordinates(point, view.multiplyToRef(camera.getProjectionMatrix(), new Matrix()));
  if (Math.abs(clip.x) > 1.3) return null;
  const { clientWidth: width, clientHeight: height } = canvas;
  const hold = (value: number, max: number, low: number) => Math.min(Math.max(value, low), max - 20);
  return { x: hold(((clip.x + 1) / 2) * width, width - MARGIN, MARGIN), y: hold(((1 - clip.y) / 2) * height, height, 90) };
}
