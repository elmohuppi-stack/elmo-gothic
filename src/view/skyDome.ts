import { Color3 } from '@babylonjs/core/Maths/math.color';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Scene } from '@babylonjs/core/scene';

// Muss innerhalb der Ferngrenze der Kamera (maxZ 200) liegen, sonst wird die Kuppel abgeschnitten.
const RADIUS = 190;

const VERTEX_SHADER = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 worldViewProjection;
varying vec4 vColor;
void main(void) {
  gl_Position = worldViewProjection * vec4(position, 1.0);
  vColor = color;
}
`;

const FRAGMENT_SHADER = `
precision highp float;
varying vec4 vColor;
void main(void) {
  gl_FragColor = vColor;
}
`;

export interface SkyDome {
  /** Färbt den Himmel: unten am Horizont die Nebelfarbe, oben die Himmelsfarbe. */
  setColors(horizon: Color3, zenith: Color3): void;
}

/**
 * Halbkugel um die Kamera mit Farbverlauf. Der Horizont hat die Nebelfarbe,
 * damit am Ende der Sicht keine Kante entsteht.
 */
export function createSkyDome(scene: Scene): SkyDome {
  const dome: Mesh = CreateSphere('sky_dome', { diameter: RADIUS * 2, segments: 24 }, scene);
  dome.infiniteDistance = true;
  dome.isPickable = false;

  // Die Farbe kommt pro Ecke, ohne Licht: der Verlauf bleibt so, wie er gesetzt wurde.
  const material = new ShaderMaterial(
    'sky_dome',
    scene,
    { vertexSource: VERTEX_SHADER, fragmentSource: FRAGMENT_SHADER },
    { attributes: ['position', 'color'], uniforms: ['worldViewProjection'] },
  );
  material.backFaceCulling = false;
  dome.material = material;

  const positions = dome.getVerticesData(VertexBuffer.PositionKind);
  if (!positions) throw new Error('Himmelskuppel ohne Positionen');
  const height = Array.from({ length: positions.length / 3 }, (_, i) => (positions[i * 3 + 1] ?? 0) / RADIUS);
  const colors = new Float32Array(height.length * 4);

  return {
    setColors(horizon, zenith) {
      height.forEach((h, i) => {
        const t = Math.min(Math.max(h, 0), 1);
        colors[i * 4] = horizon.r + (zenith.r - horizon.r) * t;
        colors[i * 4 + 1] = horizon.g + (zenith.g - horizon.g) * t;
        colors[i * 4 + 2] = horizon.b + (zenith.b - horizon.b) * t;
        colors[i * 4 + 3] = 1;
      });
      dome.setVerticesData(VertexBuffer.ColorKind, colors, true);
    },
  };
}
