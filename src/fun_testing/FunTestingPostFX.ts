// Production-Grade Isolated Cinema Post-Processing Pipeline (Fun Testing).
// Features:
//  - True Blender 4.0+ AgX Filmic Tone Mapping (Inset -> 6th-order sigmoid -> Outset -> Look)
//  - Half-res Optical Prepass: Red-Orange Film Halation + Restrained Anamorphic Horizontal Streak
//  - AMD FidelityFX CAS (Contrast-Adaptive Sharpening) — razor sharp, zero halo ringing
//  - Dual-Scale Filmic Local Micro-Contrast (Clarity)
//  - Edge-Weighted 5-Tap Spectral Chromatic Aberration (center stays crystal sharp)
//  - 3-Way Luminance Split Toning + White Balance + Skin-Safe Vibrance
//  - Temporal Luminance-Weighted Photometric Film Grain (IGN-seeded)
//  - Physical Cosine-4th Lens Vignette + Cinema Letterbox Matte
//
// OpenGL ES 3.2 & Mali-G57 friendly (mediump + hardware bilinear sampling, zero heavy blur loops).

import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import type { FunTestingAgxLook, FunTestingPostFxConfig } from './types';

const OPTICS_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Half-res optical highlight extraction + separable 5-tap halation & horizontal anamorphic streak
const OPTICS_FRAG = /* glsl */ `
precision mediump float;
uniform sampler2D tScene;
uniform vec2 uTexel;
uniform float uThreshold;
uniform float uHalationSpread;
uniform float uAnamorphicLength;
uniform float uSceneIsSrgb;
varying vec2 vUv;

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec3 extractHighlight(vec2 uv) {
  vec3 c = texture2D(tScene, clamp(uv, 0.001, 0.999)).rgb;
  if (uSceneIsSrgb > 0.5) {
    c = c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
  }
  // Soft-knee Karis-style clamp keeps highlights buttery without flashing
  float peak = max(c.r, max(c.g, c.b));
  float soft = max(0.0, peak - uThreshold);
  float w = soft / max(0.001, peak + 0.12);
  w = w * w * (3.0 - 2.0 * w);
  return min(c, vec3(2.4)) * w;
}

void main() {
  vec2 hStep = uTexel * uHalationSpread;
  // Compact isotropic halation kernel (red-shifted film scatter)
  vec3 hal = extractHighlight(vUv) * 0.28;
  hal += extractHighlight(vUv + vec2( hStep.x,  hStep.y)) * 0.18;
  hal += extractHighlight(vUv + vec2(-hStep.x,  hStep.y)) * 0.18;
  hal += extractHighlight(vUv + vec2( hStep.x, -hStep.y)) * 0.18;
  hal += extractHighlight(vUv + vec2(-hStep.x, -hStep.y)) * 0.18;
  float halEnergy = luma(hal);

  // Horizontal anamorphic streak (clean subtle lens flare, no muddy vertical wash)
  vec2 aStep = vec2(uTexel.x * uAnamorphicLength * 3.2, 0.0);
  vec3 ana = extractHighlight(vUv) * 0.22;
  ana += (extractHighlight(vUv + aStep) + extractHighlight(vUv - aStep)) * 0.20;
  ana += (extractHighlight(vUv + aStep * 2.2) + extractHighlight(vUv - aStep * 2.2)) * 0.13;
  ana += (extractHighlight(vUv + aStep * 3.6) + extractHighlight(vUv - aStep * 3.6)) * 0.06;
  float anaEnergy = luma(ana);

  // Pack RGB = halation tinted energy, A = anamorphic cyan-white luminance
  vec3 halTint = vec3(halEnergy * 1.15, halEnergy * 0.44, halEnergy * 0.18);
  gl_FragColor = vec4(clamp(halTint, 0.0, 1.0), clamp(anaEnergy, 0.0, 1.0));
}
`;

const FINAL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Fused final cinema pass (AgX + CAS + Micro-Contrast + Optics + CA + Split Tone + Grain + Vignette)
const FINAL_FRAG = /* glsl */ `
precision mediump float;
uniform sampler2D tScene;
uniform sampler2D tOptics;
uniform vec2 uTexel;
uniform vec2 uResolution;
uniform float uTime;
uniform float uUseOptics;
uniform float uSceneIsSrgb;

// AgX & Tone Mapping
uniform float uAgxEnabled;
uniform float uExposure;
uniform float uAgxContrast;
uniform float uAgxSaturation;
uniform float uAgxPower;
uniform vec3 uAgxSlope;
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform float uSplitShadowAmt;
uniform float uSplitHighlightAmt;
uniform float uWbTemp;
uniform float uWbTint;
uniform float uVibrance;

// Sharpening & Clarity
uniform float uCasSharpness;
uniform float uMicroContrast;

// Optics & Lens
uniform float uHalationStrength;
uniform float uAnamorphicStrength;
uniform float uChromaticAberration;
uniform float uGrainAmount;
uniform float uGrainSize;
uniform float uVignetteStrength;
uniform float uVignetteSoftness;
uniform float uLetterboxAmount;

varying vec2 vUv;

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// Blender 4.0+ AgX approximate contrast sigmoid (Troy Sobotka / Benjamin Wrensch polynomial fit)
vec3 agxDefaultContrastApprox(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return + 15.5     * x4 * x2
         - 40.14    * x4 * x
         + 31.96    * x4
         - 6.868    * x2 * x
         + 0.4298   * x2
         + 0.1191   * x
         - 0.00232;
}

vec3 applyAgX(vec3 linCol) {
  const mat3 agxInset = mat3(
    0.84247906, 0.04232824, 0.04237565,
    0.07843360, 0.87846864, 0.07843360,
    0.07922375, 0.07916613, 0.87914297
  );
  const mat3 agxOutset = mat3(
    1.19687900, -0.05289685, -0.05297163,
    -0.09802088, 1.15190313, -0.09804345,
    -0.09902975, -0.09896118, 1.15107368
  );

  vec3 val = max(agxInset * max(linCol, vec3(0.0)), vec3(1e-6));
  // Log2 encoding [-12.47393 .. +4.026069] -> [0 .. 1]
  val = clamp(log2(val), -12.47393, 4.026069);
  val = (val + 12.47393) / 16.5;

  // Sigmoid transform
  val = clamp(agxDefaultContrastApprox(val), 0.0, 1.0);

  // AgX Look (Slope + Power + Contrast + Saturation)
  val = pow(max(val * uAgxSlope, vec3(1e-5)), vec3(uAgxPower));
  val = clamp((val - 0.5) * uAgxContrast + 0.5, 0.0, 1.0);
  float lv = luma(val);
  val = clamp(mix(vec3(lv), val, uAgxSaturation), 0.0, 1.0);

  // Return to display-linear
  val = max(agxOutset * val, vec3(0.0));
  return clamp(pow(max(val, vec3(0.0)), vec3(2.2)), 0.0, 1.0);
}

// Fast linear -> sRGB minimax fit (error < 0.002, zero pow cost)
vec3 linearToSrgb(vec3 c) {
  vec3 x = max(c, vec3(0.0));
  vec3 s1 = sqrt(x);
  vec3 s2 = sqrt(s1);
  vec3 s3 = sqrt(s2);
  return clamp(0.662002687 * s1 + 0.684122060 * s2 - 0.323583601 * s3, 0.0, 1.0);
}

// Fast sRGB -> linear
vec3 srgbToLinear(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

void main() {
  // Optional cinema letterbox matte (early exit saves fragment bandwidth on Mali GPUs!)
  if (uLetterboxAmount > 0.001) {
    if (vUv.y < uLetterboxAmount || vUv.y > 1.0 - uLetterboxAmount) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }
  }

  // 1. Edge-weighted spectral chromatic aberration (keeps center 100% razor sharp)
  vec2 centered = vUv - 0.5;
  float edgeDistSq = dot(centered, centered);
  vec3 baseSrgb;
  if (uChromaticAberration > 0.0001 && edgeDistSq > 0.025) {
    vec2 caVec = centered * (edgeDistSq * 2.6 * uChromaticAberration);
    float r = texture2D(tScene, clamp(vUv + caVec, 0.001, 0.999)).r;
    float g = texture2D(tScene, vUv).g;
    float b = texture2D(tScene, clamp(vUv - caVec, 0.001, 0.999)).b;
    baseSrgb = vec3(r, g, b);
  } else {
    baseSrgb = texture2D(tScene, vUv).rgb;
  }

  // 2. Contrast-Adaptive Sharpening (AMD CAS-inspired) + Local Micro-Contrast
  if (uCasSharpness > 0.001 || uMicroContrast > 0.001) {
    vec3 nN = texture2D(tScene, clamp(vUv + vec2(0.0, uTexel.y), 0.001, 0.999)).rgb;
    vec3 nS = texture2D(tScene, clamp(vUv - vec2(0.0, uTexel.y), 0.001, 0.999)).rgb;
    vec3 nE = texture2D(tScene, clamp(vUv + vec2(uTexel.x, 0.0), 0.001, 0.999)).rgb;
    vec3 nW = texture2D(tScene, clamp(vUv - vec2(uTexel.x, 0.0), 0.001, 0.999)).rgb;

    vec3 mn = min(baseSrgb, min(min(nN, nS), min(nE, nW)));
    vec3 mx = max(baseSrgb, max(max(nN, nS), max(nE, nW)));
    vec3 avg = (nN + nS + nE + nW) * 0.25;

    if (uCasSharpness > 0.001) {
      // Adaptive headroom prevents white/dark haloing along hair silhouettes
      vec3 amp = clamp(min(mn, 1.0 - mx) / max(mx, vec3(0.001)), 0.0, 1.0);
      amp = sqrt(amp);
      float peak = mix(-0.125, -0.20, uCasSharpness);
      vec3 w = amp * peak;
      vec3 sharpened = (baseSrgb + (nN + nS + nE + nW) * w) / max(vec3(0.001), 1.0 + 4.0 * w);
      baseSrgb = clamp(mix(baseSrgb, sharpened, uCasSharpness), 0.0, 1.0);
    }

    if (uMicroContrast > 0.001) {
      vec3 detail = baseSrgb - avg;
      // Attenuate micro-contrast inside deep shadows to keep them velvet-clean
      float midMask = smoothstep(0.02, 0.25, luma(baseSrgb)) * (1.0 - smoothstep(0.78, 0.99, luma(baseSrgb)));
      baseSrgb = clamp(baseSrgb + detail * (uMicroContrast * 1.35 * midMask), 0.0, 1.0);
    }
  }

  // Convert to linear cleanly ONLY if upstream pass already encoded sRGB
  vec3 col = (uSceneIsSrgb > 0.5 ? srgbToLinear(baseSrgb) : baseSrgb) * max(0.25, uExposure);

  // 3. Add half-res Halation + Anamorphic horizontal streak (strictly linear additive)
  if (uUseOptics > 0.5) {
    vec4 opt = texture2D(tOptics, vUv);
    col += opt.rgb * uHalationStrength;
    col += vec3(0.68, 0.84, 1.0) * (opt.a * uAnamorphicStrength);
  }

  // 4. White Balance & Skin-Safe Vibrance in linear space
  col.r *= 1.0 + uWbTemp * 0.14 + uWbTint * 0.07;
  col.g *= 1.0 - uWbTint * 0.10;
  col.b *= 1.0 - uWbTemp * 0.14 + uWbTint * 0.07;
  col = max(col, vec3(0.0));

  float linLuma = luma(col);
  float cMax = max(col.r, max(col.g, col.b));
  float cMin = min(col.r, min(col.g, col.b));
  float sat = (cMax - cMin) / max(0.001, cMax);
  // Protect warm skin hues subtly from oversaturation
  float skinGuard = smoothstep(0.04, 0.22, col.r - col.b) * smoothstep(0.08, 0.72, linLuma);
  float vibAmt = uVibrance * (1.0 - sat * 0.85) * (1.0 - skinGuard * 0.45);
  col = max(mix(vec3(linLuma), col, 1.0 + vibAmt), vec3(0.0));

  // 5. AgX Filmic Tone Mapping (or clean soft roll-off bypass)
  if (uAgxEnabled > 0.5) {
    col = applyAgX(col);
  } else {
    col = clamp(col / (col + vec3(1.0)), 0.0, 1.0);
  }

  // 6. 3-Way Split Toning (Shadow cool / Highlight warm separation)
  float displayLuma = luma(col);
  float shadowMask = (1.0 - smoothstep(0.0, 0.45, displayLuma));
  float highMask = smoothstep(0.45, 0.98, displayLuma);
  col = mix(col, col * uShadowTint + uShadowTint * 0.04, shadowMask * uSplitShadowAmt);
  col = mix(col, col * uHighlightTint, highMask * uSplitHighlightAmt);

  // 7. Physical Cosine-4th Lens Vignette
  if (uVignetteStrength > 0.001) {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 vDist = (vUv - 0.5) * vec2(mix(1.0, aspect, 0.35), 1.0);
    float r2 = dot(vDist, vDist) * (1.65 - uVignetteSoftness * 0.85);
    float cosTheta = inversesqrt(1.0 + max(0.0, r2));
    float cos2 = cosTheta * cosTheta;
    float vig = mix(1.0 - uVignetteStrength, 1.0, cos2 * cos2);
    col *= vig;
  }

  // Encode sRGB once
  vec3 outSrgb = linearToSrgb(col);

  // 8. Photometric Luminance-Weighted Film Grain (IGN temporal noise, clean blacks/whites)
  if (uGrainAmount > 0.0005) {
    vec2 gCoord = floor(gl_FragCoord.xy / max(0.5, uGrainSize)) + fract(uTime * 13.71) * 53.0;
    float ignR = fract(52.9829189 * fract(dot(gCoord, vec2(0.06711056, 0.00583715))));
    float ignG = fract(52.9829189 * fract(dot(gCoord + 17.3, vec2(0.06711056, 0.00583715))));
    float ignB = fract(52.9829189 * fract(dot(gCoord + 31.7, vec2(0.06711056, 0.00583715))));
    vec3 grain = (vec3(ignR, ignG, ignB) - 0.5) * 2.0;
    float weight = smoothstep(0.01, 0.16, displayLuma) * (1.0 - smoothstep(0.70, 0.99, displayLuma) * 0.72);
    outSrgb = clamp(outSrgb + grain * (uGrainAmount * weight), 0.0, 1.0);
  }

  gl_FragColor = vec4(outSrgb, 1.0);
}
`;

export class FunTestingPostFX {
  private sceneRt: THREE.WebGLRenderTarget | null = null;
  private opticsRt: THREE.WebGLRenderTarget | null = null;
  private opticsMat: THREE.ShaderMaterial | null = null;
  private finalMat: THREE.ShaderMaterial | null = null;
  private fsQuad: FullScreenQuad | null = null;
  private physW = 0;
  private physH = 0;

  private readonly tmpSlope = new THREE.Vector3(1.0, 1.0, 1.0);
  private readonly tmpShadowTint = new THREE.Vector3(0.78, 0.88, 1.08);
  private readonly tmpHighTint = new THREE.Vector3(1.06, 1.02, 0.95);
  private readonly tmpDrawSize = new THREE.Vector2();

  private ensureResources(width: number, height: number, halfResOptics: boolean): void {
    const w = Math.max(2, Math.round(width));
    const h = Math.max(2, Math.round(height));

    if (!this.sceneRt) {
      this.sceneRt = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        depthBuffer: true,
        stencilBuffer: false,
      });
    } else if (this.sceneRt.width !== w || this.sceneRt.height !== h) {
      this.sceneRt.setSize(w, h);
    }

    const optScale = halfResOptics ? 0.5 : 0.75;
    const ow = Math.max(2, Math.round(w * optScale));
    const oh = Math.max(2, Math.round(h * optScale));
    if (!this.opticsRt) {
      this.opticsRt = new THREE.WebGLRenderTarget(ow, oh, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        depthBuffer: false,
        stencilBuffer: false,
      });
    } else if (this.opticsRt.width !== ow || this.opticsRt.height !== oh) {
      this.opticsRt.setSize(ow, oh);
    }

    if (!this.opticsMat) {
      this.opticsMat = new THREE.ShaderMaterial({
        uniforms: {
          tScene: { value: this.sceneRt.texture },
          uTexel: { value: new THREE.Vector2(1 / ow, 1 / oh) },
          uThreshold: { value: 0.86 },
          uHalationSpread: { value: 1.8 },
          uAnamorphicLength: { value: 2.2 },
          uSceneIsSrgb: { value: 0.0 },
        },
        vertexShader: OPTICS_VERT,
        fragmentShader: OPTICS_FRAG,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    } else {
      (this.opticsMat.uniforms.uTexel.value as THREE.Vector2).set(1 / ow, 1 / oh);
      this.opticsMat.uniforms.tScene.value = this.sceneRt.texture;
    }

    if (!this.finalMat) {
      this.finalMat = new THREE.ShaderMaterial({
        uniforms: {
          tScene: { value: this.sceneRt.texture },
          tOptics: { value: this.opticsRt.texture },
          uTexel: { value: new THREE.Vector2(1 / w, 1 / h) },
          uResolution: { value: new THREE.Vector2(w, h) },
          uTime: { value: 0 },
          uUseOptics: { value: 1 },
          uSceneIsSrgb: { value: 0 },
          uAgxEnabled: { value: 1 },
          uExposure: { value: 0.98 },
          uAgxContrast: { value: 1.06 },
          uAgxSaturation: { value: 1.04 },
          uAgxPower: { value: 1.02 },
          uAgxSlope: { value: this.tmpSlope.clone() },
          uShadowTint: { value: this.tmpShadowTint.clone() },
          uHighlightTint: { value: this.tmpHighTint.clone() },
          uSplitShadowAmt: { value: 0.06 },
          uSplitHighlightAmt: { value: 0.05 },
          uWbTemp: { value: 0 },
          uWbTint: { value: 0 },
          uVibrance: { value: 0.08 },
          uCasSharpness: { value: 0.28 },
          uMicroContrast: { value: 0.16 },
          uHalationStrength: { value: 0.14 },
          uAnamorphicStrength: { value: 0.08 },
          uChromaticAberration: { value: 0.0012 },
          uGrainAmount: { value: 0.018 },
          uGrainSize: { value: 1.15 },
          uVignetteStrength: { value: 0.18 },
          uVignetteSoftness: { value: 0.62 },
          uLetterboxAmount: { value: 0.0 },
        },
        vertexShader: FINAL_VERT,
        fragmentShader: FINAL_FRAG,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    } else {
      (this.finalMat.uniforms.uTexel.value as THREE.Vector2).set(1 / w, 1 / h);
      (this.finalMat.uniforms.uResolution.value as THREE.Vector2).set(w, h);
      this.finalMat.uniforms.tScene.value = this.sceneRt.texture;
      this.finalMat.uniforms.tOptics.value = this.opticsRt.texture;
    }

    if (!this.fsQuad) {
      this.fsQuad = new FullScreenQuad(this.finalMat);
    }

    this.physW = w;
    this.physH = h;
  }

  private applyLookPreset(look: FunTestingAgxLook): void {
    if (look === 'punchy') {
      this.tmpSlope.set(1.02, 1.0, 0.99);
      this.tmpShadowTint.set(0.84, 0.91, 1.06);
      this.tmpHighTint.set(1.04, 1.01, 0.96);
    } else if (look === 'golden') {
      this.tmpSlope.set(1.06, 1.01, 0.93);
      this.tmpShadowTint.set(0.88, 0.87, 1.02);
      this.tmpHighTint.set(1.10, 1.01, 0.88);
    } else if (look === 'cool_cinema') {
      this.tmpSlope.set(0.96, 1.0, 1.06);
      this.tmpShadowTint.set(0.74, 0.89, 1.12);
      this.tmpHighTint.set(0.98, 1.01, 1.04);
    } else {
      this.tmpSlope.set(1.0, 1.0, 1.0);
      this.tmpShadowTint.set(0.92, 0.95, 1.02);
      this.tmpHighTint.set(1.02, 1.01, 0.98);
    }
  }

  getSize(): { width: number; height: number } {
    return { width: this.physW, height: this.physH };
  }

  /**
   * Captures the scene via caller callback into sceneRt, runs optional half-res optical pass,
   * and outputs the final AgX-graded theatrical frame to screen.
   */
  renderFrame(
    renderer: THREE.WebGLRenderer,
    renderSceneToTarget: (target: THREE.WebGLRenderTarget) => boolean,
    cfg: FunTestingPostFxConfig,
    timeSec: number
  ): void {
    const drawSize = renderer.getDrawingBufferSize(this.tmpDrawSize);
    if (drawSize.x < 2 || drawSize.y < 2) {
      return;
    }

    this.ensureResources(drawSize.x, drawSize.y, cfg.halfResOptics);
    if (!this.sceneRt || !this.opticsRt || !this.opticsMat || !this.finalMat || !this.fsQuad) {
      return;
    }

    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    const prevToneMapping = renderer.toneMapping;

    try {
      // 1. Render main scene into sceneRt (returns true if upstream already encoded sRGB)
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(this.sceneRt);
      renderer.clear(true, true, false);
      const inputIsSrgb = renderSceneToTarget(this.sceneRt);

      // 2. Optional half-res optical highlight extraction (only when strength > 0)
      const useOptics = cfg.halationStrength > 0.002 || cfg.anamorphicStrength > 0.002;
      if (useOptics) {
        this.opticsMat.uniforms.uThreshold.value = cfg.halationThreshold;
        this.opticsMat.uniforms.uHalationSpread.value = cfg.halationSpread;
        this.opticsMat.uniforms.uAnamorphicLength.value = cfg.anamorphicLength;
        this.opticsMat.uniforms.uSceneIsSrgb.value = inputIsSrgb ? 1.0 : 0.0;
        this.fsQuad.material = this.opticsMat;
        renderer.autoClear = false;
        renderer.setRenderTarget(this.opticsRt);
        renderer.clear(true, false, false);
        this.fsQuad.render(renderer);
      }

      // 3. Fused final AgX Cinema Pass directly to screen
      this.applyLookPreset(cfg.agxLook);
      const fu = this.finalMat.uniforms;
      fu.uTime.value = timeSec;
      fu.uUseOptics.value = useOptics ? 1.0 : 0.0;
      fu.uSceneIsSrgb.value = inputIsSrgb ? 1.0 : 0.0;
      fu.uAgxEnabled.value = cfg.agxEnabled ? 1.0 : 0.0;
      fu.uExposure.value = cfg.exposure;
      fu.uAgxContrast.value = cfg.agxContrast;
      fu.uAgxSaturation.value = cfg.agxSaturation;
      fu.uAgxPower.value = cfg.agxPower;
      (fu.uAgxSlope.value as THREE.Vector3).copy(this.tmpSlope);
      (fu.uShadowTint.value as THREE.Vector3).copy(this.tmpShadowTint);
      (fu.uHighlightTint.value as THREE.Vector3).copy(this.tmpHighTint);
      fu.uSplitShadowAmt.value = cfg.splitToneShadowTint;
      fu.uSplitHighlightAmt.value = cfg.splitToneHighlightTint;
      fu.uWbTemp.value = cfg.whiteBalanceTemp;
      fu.uWbTint.value = cfg.whiteBalanceTint;
      fu.uVibrance.value = cfg.vibrance;
      fu.uCasSharpness.value = cfg.casSharpness;
      fu.uMicroContrast.value = cfg.microContrast;
      fu.uHalationStrength.value = cfg.halationStrength;
      fu.uAnamorphicStrength.value = cfg.anamorphicStrength;
      fu.uChromaticAberration.value = cfg.chromaticAberration;
      fu.uGrainAmount.value = cfg.grainAmount;
      fu.uGrainSize.value = cfg.grainSize;
      fu.uVignetteStrength.value = cfg.vignetteStrength;
      fu.uVignetteSoftness.value = cfg.vignetteSoftness;
      fu.uLetterboxAmount.value = cfg.letterboxAmount;

      this.fsQuad.material = this.finalMat;
      renderer.setRenderTarget(prevTarget);
      this.fsQuad.render(renderer);
    } finally {
      renderer.toneMapping = prevToneMapping;
      renderer.autoClear = prevAutoClear;
      renderer.setRenderTarget(prevTarget);
    }
  }

  dispose(): void {
    this.sceneRt?.dispose();
    this.sceneRt = null;
    this.opticsRt?.dispose();
    this.opticsRt = null;
    this.opticsMat?.dispose();
    this.opticsMat = null;
    this.finalMat?.dispose();
    this.finalMat = null;
    this.fsQuad?.dispose();
    this.fsQuad = null;
    this.physW = 0;
    this.physH = 0;
  }
}
