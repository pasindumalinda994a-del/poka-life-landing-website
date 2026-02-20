import * as THREE from "three";

/*
  Water Ripple Simulation using Ping-Pong Render Targets
  - textureA <-> textureB swapping
  - mouse interaction
*/

// =============================================================================
// WATER SHADER CONFIG — Change all customizable variables in this one place
// =============================================================================

export const WATER_SHADER_CONFIG = {
  /** --- Simulation (ripple physics) --- */
  simulation: {
    simResolutionScale: 0.5,
    propagationSpeed: 0.4,
    pressureDamping: 0.12,
    velocityDecay: 0.88,
    pressureDecay: 0.9,
    rippleRadius: 50.0,
    rippleFalloff: 0.3,
    rippleIntensity: 0.85,
  },
  /** --- Display (normals & lighting of the water surface) --- */
  display: {
    normalStep: 2.0,
    normalVertical: 0.18,
    lightDirection: { x: -3, y: 10, z: 3 },
    specularPower: 45.0,
    waterColor: { r: 0.05, g: 0.35, b: 0.65 },
    lightContribution: 0.9,
  },
  /** --- Refraction (distortion of the background through the water) --- */
  refraction: {
    strength: 0.014,
    offsetScale: 160.0,
  },
} as const;

export type WaterShaderConfig = typeof WATER_SHADER_CONFIG;

/** Maps cursor speed (pixels/ms) to ripple intensity multiplier for hover-based ripples. */
export function speedToRippleMultiplier(
  speedPxPerMs: number,
  opts?: { minSpeed?: number; maxSpeed?: number; minMult?: number; maxMult?: number }
): number {
  const minSpeed = opts?.minSpeed ?? 0.1;
  const maxSpeed = opts?.maxSpeed ?? 3;
  const minMult = opts?.minMult ?? 0.1;
  const maxMult = opts?.maxMult ?? 1.3;
  const t = Math.min(1, Math.max(0, (speedPxPerMs - minSpeed) / (maxSpeed - minSpeed)));
  return minMult + t * (maxMult - minMult);
}

// =============================================================================
// Refraction material
// =============================================================================

export function createRefractionMaterial(
  rippleTex: THREE.Texture,
  bgTex: THREE.Texture,
  resolution: THREE.Vector2
): THREE.ShaderMaterial {
  const { strength, offsetScale } = WATER_SHADER_CONFIG.refraction;
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: {
      uRipple: { value: rippleTex },
      uBackground: { value: bgTex },
      uResolution: { value: resolution },
      uStrength: { value: strength },
      uOffsetScale: { value: offsetScale },
    },
    vertexShader: `
      out vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      in vec2 vUv;
      out vec4 fragColor;
      uniform sampler2D uRipple;
      uniform sampler2D uBackground;
      uniform vec2 uResolution;
      uniform float uStrength;
      uniform float uOffsetScale;

      void main() {
        vec4 data = texture(uRipple, vUv);
        float dx = data.z;
        float dy = data.w;
        vec2 refractOffset = vec2(dx, dy) * uStrength * uOffsetScale;
        vec2 bgUv = vUv + refractOffset;
        vec4 bg = texture(uBackground, bgUv);
        fragColor = vec4(bg.rgb, bg.a);
      }
    `,
  });
}

// =============================================================================
// WaterRipple class
// =============================================================================

export class WaterRipple {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private simScene: THREE.Scene;

  private width: number;
  private height: number;
  private simWidth: number;
  private simHeight: number;
  private config: WaterShaderConfig;

  private rtA: THREE.WebGLRenderTarget;
  private rtB: THREE.WebGLRenderTarget;

  private simMaterial: THREE.ShaderMaterial;
  private displayMaterial: THREE.ShaderMaterial;

  private quad: THREE.Mesh;
  private simQuad: THREE.Mesh;

  private mouse = new THREE.Vector2();
  private mouseDown = false;

  constructor(
    renderer: THREE.WebGLRenderer,
    width: number,
    height: number,
    config: Partial<WaterShaderConfig> = {}
  ) {
    this.renderer = renderer;
    this.width = width;
    this.height = height;
    this.config = this.mergeConfig(config);
    const scale = this.config.simulation.simResolutionScale;
    this.simWidth = Math.max(256, Math.round(width * scale));
    this.simHeight = Math.max(256, Math.round(height * scale));

    this.scene = new THREE.Scene();
    this.simScene = new THREE.Scene();

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.rtA = this.createRenderTarget();
    this.rtB = this.createRenderTarget();

    this.simMaterial = this.createSimulationMaterial();
    this.displayMaterial = this.createDisplayMaterial();

    this.simQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.simMaterial);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.displayMaterial);

    this.simScene.add(this.simQuad);
    this.scene.add(this.quad);
  }

  private mergeConfig(partial: Partial<WaterShaderConfig>): WaterShaderConfig {
    const s = { ...WATER_SHADER_CONFIG.simulation, ...partial.simulation };
    const d = { ...WATER_SHADER_CONFIG.display, ...partial.display };
    if (partial.display?.lightDirection) {
      d.lightDirection = { ...WATER_SHADER_CONFIG.display.lightDirection, ...partial.display.lightDirection };
    }
    if (partial.display?.waterColor) {
      d.waterColor = { ...WATER_SHADER_CONFIG.display.waterColor, ...partial.display.waterColor };
    }
    const r = { ...WATER_SHADER_CONFIG.refraction, ...partial.refraction };
    return { simulation: s, display: d, refraction: r } as WaterShaderConfig;
  }

  private createRenderTarget() {
    return new THREE.WebGLRenderTarget(this.simWidth, this.simHeight, {
      type: THREE.FloatType,
      format: THREE.RGBAFormat,
      depthBuffer: false,
      stencilBuffer: false,
    });
  }

  private createSimulationMaterial() {
    const c = this.config.simulation;
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: {
        uTexture: { value: null as THREE.Texture | null },
        uResolution: { value: new THREE.Vector2(this.simWidth, this.simHeight) },
        uMouse: { value: new THREE.Vector3(0, 0, 0) },
        uDelta: { value: 1.0 },
        uPropagationSpeed: { value: c.propagationSpeed },
        uPressureDamping: { value: c.pressureDamping },
        uVelocityDecay: { value: c.velocityDecay },
        uPressureDecay: { value: c.pressureDecay },
        uRippleRadius: { value: c.rippleRadius },
        uRippleFalloff: { value: c.rippleFalloff },
        uRippleIntensity: { value: c.rippleIntensity },
        uRippleIntensityMultiplier: { value: 1.0 },
      },
      vertexShader: `
        out vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        in vec2 vUv;
        out vec4 fragColor;

        uniform sampler2D uTexture;
        uniform vec2 uResolution;
        uniform vec3 uMouse;
        uniform float uDelta;
        uniform float uPropagationSpeed;
        uniform float uPressureDamping;
        uniform float uVelocityDecay;
        uniform float uPressureDecay;
        uniform float uRippleRadius;
        uniform float uRippleFalloff;
        uniform float uRippleIntensity;
        uniform float uRippleIntensityMultiplier;

        void main() {
          vec2 texel = 1.0 / uResolution;

          vec4 data = texture(uTexture, vUv);
          float pressure = data.x;
          float pVel = data.y;

          float p_right = texture(uTexture, vUv + vec2(texel.x, 0)).x;
          float p_left  = texture(uTexture, vUv - vec2(texel.x, 0)).x;
          float p_up    = texture(uTexture, vUv + vec2(0, texel.y)).x;
          float p_down  = texture(uTexture, vUv - vec2(0, texel.y)).x;
          float p_ur = texture(uTexture, vUv + texel).x;
          float p_ul = texture(uTexture, vUv + vec2(-texel.x, texel.y)).x;
          float p_dr = texture(uTexture, vUv + vec2(texel.x, -texel.y)).x;
          float p_dl = texture(uTexture, vUv - texel).x;

          float laplacian = (p_right + p_left + p_up + p_down) * 0.25
            + (p_ur + p_ul + p_dr + p_dl) * 0.125
            - pressure * 1.5;
          pVel += uDelta * laplacian * uPropagationSpeed;

          pressure += uDelta * pVel;

          pVel -= uPressureDamping * uDelta * pressure;
          pVel *= uVelocityDecay;
          pressure *= uPressureDecay;

          if (uMouse.z > 0.5) {
            float dist = distance(vUv * uResolution, uMouse.xy);
            float soft = smoothstep(uRippleRadius, uRippleRadius * uRippleFalloff, dist);
            pressure += uRippleIntensity * uRippleIntensityMultiplier * soft * soft;
          }

          fragColor = vec4(pressure, pVel,
            (p_right - p_left) * 0.5,
            (p_up - p_down) * 0.5
          );
        }
      `,
    });
  }

  private createDisplayMaterial() {
    const c = this.config.display;
    const lightDir = new THREE.Vector3(c.lightDirection.x, c.lightDirection.y, c.lightDirection.z);
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: {
        uTexture: { value: null as THREE.Texture | null },
        uResolution: { value: new THREE.Vector2(this.simWidth, this.simHeight) },
        uNormalStep: { value: c.normalStep },
        uNormalVertical: { value: c.normalVertical },
        uLightDirection: { value: lightDir },
        uSpecularPower: { value: c.specularPower },
        uWaterColor: { value: new THREE.Color(c.waterColor.r, c.waterColor.g, c.waterColor.b) },
        uLightContribution: { value: c.lightContribution },
      },
      vertexShader: `
        out vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        in vec2 vUv;
        out vec4 fragColor;
        uniform sampler2D uTexture;
        uniform vec2 uResolution;
        uniform float uNormalStep;
        uniform float uNormalVertical;
        uniform vec3 uLightDirection;
        uniform float uSpecularPower;
        uniform vec3 uWaterColor;
        uniform float uLightContribution;

        void main() {
          vec2 texel = 1.0 / uResolution;
          vec2 d = texel * uNormalStep;
          float h_r = texture(uTexture, vUv + vec2(d.x, 0)).x;
          float h_l = texture(uTexture, vUv - vec2(d.x, 0)).x;
          float h_u = texture(uTexture, vUv + vec2(0, d.y)).x;
          float h_d = texture(uTexture, vUv - vec2(0, d.y)).x;
          float dx = (h_r - h_l) * 0.5;
          float dy = (h_u - h_d) * 0.5;

          vec3 normal = normalize(vec3(-dx, uNormalVertical, -dy));
          float light = pow(max(0.0,
            dot(normal, normalize(uLightDirection))
          ), uSpecularPower);

          vec3 color = uWaterColor + light * uLightContribution;

          fragColor = vec4(color, 1.0);
        }
      `,
    });
  }

  update(outputTarget?: THREE.WebGLRenderTarget | null) {
    this.simMaterial.uniforms.uTexture.value = this.rtA.texture;
    this.simMaterial.uniforms.uMouse.value.set(
      this.mouse.x,
      this.mouse.y,
      this.mouseDown ? 1 : 0
    );

    this.renderer.setRenderTarget(this.rtB);
    this.renderer.render(this.simScene, this.camera);

    [this.rtA, this.rtB] = [this.rtB, this.rtA];

    this.displayMaterial.uniforms.uTexture.value = this.rtA.texture;

    this.renderer.setRenderTarget(outputTarget ?? null);
    this.renderer.render(this.scene, this.camera);
  }

  setMouse(x: number, y: number, active: boolean, intensityMultiplier?: number) {
    const sx = x * (this.simWidth / this.width);
    const sy = this.simHeight - y * (this.simHeight / this.height);
    this.mouse.set(sx, sy);
    this.mouseDown = active;
    this.simMaterial.uniforms.uRippleIntensityMultiplier.value = active
      ? (intensityMultiplier ?? 1)
      : 1;
  }

  getSimulationTexture(): THREE.Texture {
    return this.rtA.texture;
  }

  setSize(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    const scale = this.config.simulation.simResolutionScale;
    this.simWidth = Math.max(256, Math.round(width * scale));
    this.simHeight = Math.max(256, Math.round(height * scale));
    this.rtA.dispose();
    this.rtB.dispose();
    this.rtA = this.createRenderTarget();
    this.rtB = this.createRenderTarget();
    this.simMaterial.uniforms.uResolution.value.set(this.simWidth, this.simHeight);
    this.displayMaterial.uniforms.uResolution.value.set(this.simWidth, this.simHeight);
  }

  dispose() {
    this.rtA.dispose();
    this.rtB.dispose();
    this.simMaterial.dispose();
    this.displayMaterial.dispose();
    this.quad.geometry.dispose();
    this.simQuad.geometry.dispose();
  }
}
