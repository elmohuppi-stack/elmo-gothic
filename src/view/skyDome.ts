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
varying vec3 vDirection;
void main(void) {
  vDirection = position;
  gl_Position = worldViewProjection * vec4(position, 1.0);
  vColor = color;
}
`;

const FRAGMENT_SHADER = `
precision highp float;
uniform float time;
uniform vec3 cloudColor;
varying vec4 vColor;
varying vec3 vDirection;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main(void) {
  // Wolken als Rauschen auf einer gedachten Decke, ziehen langsam.
  vec3 dir = normalize(vDirection);
  float up = max(dir.y, 0.0);
  vec2 uv = dir.xz / (up + 0.18) * 1.6 + vec2(time * 0.012, time * 0.005);
  float density = 0.0;
  float weight = 0.5;
  for (int i = 0; i < 4; i++) {
    density += weight * noise(uv);
    uv = uv * 2.03 + 1.7;
    weight *= 0.5;
  }
  float cloud = smoothstep(0.45, 0.75, density) * smoothstep(0.02, 0.22, up);
  gl_FragColor = vec4(mix(vColor.rgb, cloudColor, cloud * 0.8), 1.0);
}
`;

export interface SkyDome {
  /** Färbt den Himmel: unten am Horizont die Nebelfarbe, oben die Himmelsfarbe. */
  setColors(horizon: Color3, zenith: Color3): void;
  /** Lässt die Wolken ziehen. */
  setTime(seconds: number): void;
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
    { attributes: ['position', 'color'], uniforms: ['worldViewProjection', 'time', 'cloudColor'] },
  );
  material.backFaceCulling = false;
  dome.material = material;

  const positions = dome.getVerticesData(VertexBuffer.PositionKind);
  if (!positions) throw new Error('Himmelskuppel ohne Positionen');
  const height = Array.from({ length: positions.length / 3 }, (_, i) => (positions[i * 3 + 1] ?? 0) / RADIUS);
  const colors = new Float32Array(height.length * 4);

  material.setFloat('time', 0);

  return {
    setTime(seconds) {
      material.setFloat('time', seconds);
    },
    setColors(horizon, zenith) {
      // Etwas heller als der Horizont, so passen die Wolken auch zu Abend und Nacht.
      material.setColor3('cloudColor', new Color3(horizon.r * 1.2 + 0.05, horizon.g * 1.2 + 0.05, horizon.b * 1.2 + 0.05));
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
