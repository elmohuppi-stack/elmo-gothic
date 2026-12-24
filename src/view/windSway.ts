import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';

/** Gemeinsame Uhr für alles, was sich im Wind bewegt. */
export interface WindClock {
  seconds: number;
}

/**
 * Lässt Laub und Gras im Vertex-Shader schwanken, ohne Rechenzeit auf der CPU.
 * Der Ausschlag wächst mit der Höhe über dem Fuß der Pflanze, der Fuß bleibt stehen.
 * Die Schatten bewegen sich nicht mit.
 */
export class WindSway extends MaterialPluginBase {
  constructor(
    material: Material,
    private readonly strength: number,
    private readonly clock: WindClock,
  ) {
    super(material, 'WindSway', 200, { WINDSWAY: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'WindSway';
  }

  override prepareDefines(defines: MaterialDefines): void {
    (defines as unknown as Record<string, boolean>)['WINDSWAY'] = true;
  }

  override getUniforms() {
    return {
      ubo: [{ name: 'windData', size: 2, type: 'vec2' }],
      vertex: '#ifdef WINDSWAY\nuniform vec2 windData;\n#endif',
    };
  }

  override bindForSubMesh(uniforms: UniformBuffer): void {
    uniforms.updateFloat2('windData', this.clock.seconds, this.strength);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType !== 'vertex') return null;
    return {
      // finalWorld[3] ist der Fuß der Kopie, auch bei Thin Instances.
      CUSTOM_VERTEX_UPDATE_WORLDPOS: `
#ifdef WINDSWAY
  vec3 windOrigin = finalWorld[3].xyz;
  float windTime = windData.x;
  float gust = 0.7 + 0.3 * sin(windTime * 0.5 - windOrigin.x * 0.05);
  float sway = sin(windTime * 1.5 + windOrigin.x * 0.23 + windOrigin.z * 0.17)
    + 0.35 * sin(windTime * 3.3 + windOrigin.x * 1.1 + windOrigin.z * 0.7)
    + 0.15 * sin(windTime * 5.0 + worldPos.x * 3.0 + worldPos.y * 2.0);
  worldPos.xz += vec2(1.0, 0.45) * sway * gust * windData.y * max(worldPos.y - windOrigin.y, 0.0);
#endif
`,
    };
  }
}
