import * as THREE from 'three';
import { DEFAULT_STAGE_PROPERTIES, StageBackdrop, StageProperties } from '../types';
import { getShowcasePreset } from './StageThemes';

export interface StageEngineOptions {
  keyLight?: THREE.DirectionalLight;
  rimLight?: THREE.DirectionalLight;
  hemiLight?: THREE.HemisphereLight;
  isMobileDevice?: boolean;
  isSoftwareGl?: boolean;
  active?: boolean;
  helioPerfMode?: boolean;
}

export interface StageUpdateOptions {
  focusX?: number;
  focusZ?: number;
  impulseX?: number;
  impulseZ?: number;
  isPlaying?: boolean;
}

/**
 * Ultra-lightweight 60fps Dance Showcase Studio Engine.
 * Replaces all heavy built-in Kawaii/Modular architecture, HD textures, sky shaders,
 * particle systems, and LUTs with:
 * - Seamless vertical gradient studio cyclorama dome (zero textures, ~5 ALU ops)
 * - Clean matte/satin circular stage floor with soft radial edge feather
 * - Optional hairline showcase ring & subtle floor reference grid
 * - Balanced, flattering 3-point key / hemisphere fill / rim separation lighting
 */
export class KawaiiStageEngine {
  private scene: THREE.Scene;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ownsLights = false;
  private isActive: boolean;
  private sceneFogEnabled = false;
  private disposed = false;

  currentBackdrop: StageBackdrop = 'obsidian';
  stageNeonColor = '#ff1744';
  stageProperties: StageProperties = {
    ...DEFAULT_STAGE_PROPERTIES,
    moodPresetId: 'obsidian_studio',
  };
  stageFloorFog = false;

  private stageGroup: THREE.Group;
  private cycloramaGeo: THREE.SphereGeometry;
  private cycloramaMat: THREE.ShaderMaterial;
  private cycloramaMesh: THREE.Mesh;

  private floorGeo: THREE.CircleGeometry;
  private floorMat: THREE.MeshStandardMaterial;
  private floorMesh: THREE.Mesh;

  private ringGeo: THREE.RingGeometry;
  private ringMat: THREE.MeshBasicMaterial;
  private ringMesh: THREE.Mesh;

  private gridHelper: THREE.GridHelper;

  private readonly _tmpColorA = new THREE.Color();
  private readonly _tmpColorB = new THREE.Color();
  private readonly _warmTint = new THREE.Color(0xfff0dd);
  private readonly _coolTint = new THREE.Color(0xf0f6ff);
  private readonly floorHorizonUniform = { value: new THREE.Color(0x101014) };

  constructor(
    scene: THREE.Scene,
    _renderer: THREE.WebGLRenderer,
    options: StageEngineOptions = {}
  ) {
    this.scene = scene;
    this.isActive = options.active ?? true;

    if (options.keyLight && options.rimLight && options.hemiLight) {
      this.keyLight = options.keyLight;
      this.rimLight = options.rimLight;
      this.hemiLight = options.hemiLight;
    } else {
      this.ownsLights = true;
      this.keyLight = options.keyLight ?? new THREE.DirectionalLight(0xfff9f5, 1.42);
      this.keyLight.position.set(2.6, 4.4, 3.4);
      this.rimLight = options.rimLight ?? new THREE.DirectionalLight(0xffffff, 1.15);
      this.rimLight.position.set(-2.6, 2.5, -3.4);
      this.hemiLight = options.hemiLight ?? new THREE.HemisphereLight(0xd4d8e2, 0x1a1a22, 0.56);
      if (!options.keyLight) this.scene.add(this.keyLight);
      if (!options.rimLight) this.scene.add(this.rimLight);
      if (!options.hemiLight) this.scene.add(this.hemiLight);
    }

    this.stageGroup = new THREE.Group();
    this.stageGroup.name = 'ShowcaseStudioStage';
    this.stageGroup.visible = this.isActive;

    // 1. Zero-texture seamless studio cyclorama gradient dome
    this.cycloramaGeo = new THREE.SphereGeometry(42, 24, 16);
    this.cycloramaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color(0x040406) },
        uHorizonColor: { value: new THREE.Color(0x101014) },
        uGlowColor: { value: new THREE.Color(0xff1744) },
        uGlowStrength: { value: 0.08 },
      },
      vertexShader: `
        varying float vHeight;
        varying vec3 vDir;
        void main() {
          vec3 n = normalize(position);
          vHeight = n.y;
          vDir = n;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGlowColor;
        uniform float uGlowStrength;
        varying float vHeight;
        varying vec3 vDir;
        void main() {
          float h = clamp(vHeight * 1.45 + 0.12, 0.0, 1.0);
          float g = smoothstep(0.0, 1.0, h);
          vec3 col = mix(uHorizonColor, uTopColor, g);
          // Subtle studio back-wall key pool centered behind the dancer
          float backPool = max(0.0, -vDir.z) * exp(-abs(vHeight - 0.14) * 3.8);
          col += uGlowColor * (backPool * backPool * uGlowStrength);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.cycloramaMesh = new THREE.Mesh(this.cycloramaGeo, this.cycloramaMat);
    this.cycloramaMesh.frustumCulled = false;
    this.cycloramaMesh.renderOrder = -10;
    this.stageGroup.add(this.cycloramaMesh);

    // 2. Clean circular dance floor receiving crisp soft shadows, with radial rim fade into horizon
    this.floorGeo = new THREE.CircleGeometry(14, 48);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0x0c0c10,
      roughness: 0.62,
      metalness: 0.08,
      envMapIntensity: 0.35,
    });
    this.floorMat.onBeforeCompile = (shader) => {
      shader.uniforms.uFloorHorizonColor = this.floorHorizonUniform;
      shader.vertexShader =
        'varying float vFloorRadial;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvFloorRadial = length(position.xy) / 14.0;'
        );
      shader.fragmentShader =
        'uniform vec3 uFloorHorizonColor;\nvarying float vFloorRadial;\n' +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          float floorRimFade = smoothstep(0.58, 0.98, vFloorRadial);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFloorHorizonColor, floorRimFade);`
        );
    };
    this.floorMesh = new THREE.Mesh(this.floorGeo, this.floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.y = 0;
    this.floorMesh.receiveShadow = true;
    this.floorMesh.castShadow = false;
    this.stageGroup.add(this.floorMesh);

    // 3. Crisp minimal showcase stage halo ring (single thin RingGeometry)
    this.ringGeo = new THREE.RingGeometry(2.38, 2.43, 64);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xff1744,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.004;
    this.stageGroup.add(this.ringMesh);

    // 4. Optional clean floor reference grid
    this.gridHelper = new THREE.GridHelper(16, 16, 0x44444e, 0x1c1c22);
    this.gridHelper.position.y = 0.003;
    const gridMats = Array.isArray(this.gridHelper.material)
      ? this.gridHelper.material
      : [this.gridHelper.material];
    for (let i = 0; i < gridMats.length; i++) {
      const m = gridMats[i];
      if (m instanceof THREE.LineBasicMaterial) {
        m.transparent = true;
        m.opacity = 0.28;
        m.depthWrite = false;
      }
    }
    this.gridHelper.visible = false;
    this.stageGroup.add(this.gridHelper);

    this.scene.add(this.stageGroup);
    this.applyShowcaseVisuals();
  }

  getStageGroup(): THREE.Group {
    return this.stageGroup;
  }

  getFloorMesh(): THREE.Mesh {
    return this.floorMesh;
  }

  getStudioEnvMap(): THREE.Texture | null {
    return null;
  }

  setSmartFrustumCulling(_enabled: boolean): void {}
  setOverdrawReduction(_enabled: boolean): void {}
  setMirrorFxHidden(_hidden: boolean): void {}
  setModelLoadTier(_visibleModelCount: number): void {}
  setHelioPerfMode(_enabled: boolean): void {}

  setStageFloorFog(enabled: boolean): void {
    this.stageFloorFog = Boolean(enabled);
  }

  setSceneFogEnabled(enabled: boolean): void {
    this.sceneFogEnabled = Boolean(enabled);
    if (this.isActive) this.applyShowcaseVisuals();
  }

  setActive(active: boolean): void {
    this.isActive = active;
    this.stageGroup.visible = active;
    if (active) {
      this.applyShowcaseVisuals();
    }
  }

  setCustomStageOverlayMode(
    _active: boolean,
    _showSky: boolean,
    _showParticles: boolean,
    _showFloorFog: boolean,
    _floorY: number
  ): void {
    // Keep custom stages pure and zero-overhead
    if (!this.isActive) {
      this.stageGroup.visible = false;
    }
  }

  normalizeBackdrop(b?: StageBackdrop | string | null): StageBackdrop {
    if (b === 'nothing_at_all' || b === 'transparent_dark') return 'nothing_at_all';
    return 'obsidian';
  }

  setBackdrop(backdrop: StageBackdrop, neonColor?: string): void {
    if (neonColor) this.stageNeonColor = neonColor;
    this.currentBackdrop = this.normalizeBackdrop(backdrop);
    if (!this.isActive) {
      this.stageGroup.visible = false;
      return;
    }
    if (this.currentBackdrop === 'nothing_at_all') {
      this.stageGroup.visible = false;
      this.scene.background = new THREE.Color(0x060608);
      this.scene.fog = null;
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 1.38;
      this.rimLight.color.setHex(0xffffff);
      this.rimLight.intensity = 0.95;
      this.hemiLight.color.setHex(0xf4f4f5);
      this.hemiLight.groundColor.setHex(0x222228);
      this.hemiLight.intensity = 0.62;
      return;
    }
    this.stageGroup.visible = true;
    this.applyShowcaseVisuals();
  }

  setStageProperties(props: StageProperties): void {
    this.stageProperties = { ...props };
    if (this.isActive && this.currentBackdrop !== 'nothing_at_all') {
      this.applyShowcaseVisuals();
    }
  }

  private applyShowcaseVisuals(): void {
    if (this.disposed) return;
    const p = this.stageProperties;
    const preset = getShowcasePreset(p.moodPresetId);

    const topHex = p.skyTintEnabled && p.skyCustomTopColor ? p.skyCustomTopColor : preset.bgTop;
    const horHex =
      p.skyTintEnabled && p.skyCustomHorizonColor ? p.skyCustomHorizonColor : preset.bgHorizon;
    const floorHex =
      p.floorTintEnabled && p.floorCustomColor ? p.floorCustomColor : preset.floorColor;
    const rimHex = p.customTintEnabled && p.customNeonColor ? p.customNeonColor : preset.rimColor;
    const ringHex = p.customTintEnabled && p.customNeonColor ? p.customNeonColor : preset.ringColor;

    this._tmpColorA.set(topHex);
    this._tmpColorB.set(horHex);
    this.scene.background = this._tmpColorA.clone();

    // Only apply distance fog when explicitly enabled so zoomed-out models never get veiled/blurred
    if (this.sceneFogEnabled) {
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(this._tmpColorB);
        this.scene.fog.density = 0.036;
      } else {
        this.scene.fog = new THREE.FogExp2(this._tmpColorB.getHex(), 0.036);
      }
    } else {
      this.scene.fog = null;
    }

    // Cyclorama dome uniforms + matching floor outer rim horizon blend
    const skyScale = THREE.MathUtils.clamp(p.skyBrightness ?? 1.0, 0.25, 1.8);
    this.cycloramaMat.uniforms.uTopColor.value.copy(this._tmpColorA).multiplyScalar(skyScale);
    this.cycloramaMat.uniforms.uHorizonColor.value.copy(this._tmpColorB).multiplyScalar(skyScale);
    this.floorHorizonUniform.value
      .copy(this._tmpColorB)
      .lerp(this._tmpColorA, 0.12)
      .multiplyScalar(skyScale);
    this.cycloramaMat.uniforms.uGlowColor.value.set(rimHex);
    const rimStrength = THREE.MathUtils.clamp(p.neonGlow ?? 0.9, 0, 2.0);
    this.cycloramaMat.uniforms.uGlowStrength.value =
      preset.id === 'soft_white' ? 0.04 * rimStrength : 0.14 * rimStrength;

    // Floor finish
    const floorBright = THREE.MathUtils.clamp(0.65 + (p.floorAmbient ?? 0.56) * 0.72, 0.4, 1.6);
    this.floorMat.color.set(floorHex).multiplyScalar(floorBright);
    const gloss = THREE.MathUtils.clamp(p.floorGlossiness ?? 0.38, 0.0, 1.0);
    this.floorMat.roughness = THREE.MathUtils.clamp(0.95 - gloss * 0.65, 0.22, 0.95);
    this.floorMat.metalness = THREE.MathUtils.clamp(preset.floorMetalness + gloss * 0.12, 0.0, 0.35);

    // Stage scale
    const s = THREE.MathUtils.clamp(p.stageScale ?? 1.0, 0.7, 1.6);
    this.floorMesh.scale.set(s, s, 1);
    this.ringMesh.scale.set(s, s, 1);
    this.gridHelper.scale.set(s, 1, s);

    // Ring & Grid toggles
    this.ringMesh.visible = Boolean(p.daisVisible ?? preset.ringVisible);
    this.ringMat.color.set(ringHex);
    this.ringMat.opacity = THREE.MathUtils.clamp(0.30 + rimStrength * 0.32, 0.18, 0.92);

    this.gridHelper.visible = p.floorPattern === 'grid';

    // Flattering 3-point dance showcase lighting
    const warmth = THREE.MathUtils.clamp(p.keyLightWarmth ?? preset.keyLightWarmth, 0, 1);
    const keyMul = THREE.MathUtils.clamp(p.spotlightIntensity ?? 1.0, 0.2, 2.2);
    this.keyLight.color.copy(this._coolTint).lerp(this._warmTint, warmth);
    this.keyLight.intensity = preset.keyIntensity * keyMul;
    this.keyLight.position.set(2.6, 4.4, 3.4);

    this.rimLight.color.set(rimHex);
    this.rimLight.intensity = preset.rimIntensity * THREE.MathUtils.clamp(rimStrength, 0, 2.0);
    this.rimLight.position.set(-2.6, 2.5, -3.4);

    this.hemiLight.color.set(preset.hemiSky);
    this.hemiLight.groundColor.set(preset.hemiGround);
    this.hemiLight.intensity =
      preset.hemiIntensity * THREE.MathUtils.clamp(0.65 + (p.floorAmbient ?? 0.56) * 0.65, 0.4, 1.5);
  }

  update(_dt: number, _opts?: StageUpdateOptions): void {
    // Zero per-frame work: locked 60fps idle & dancing showcase!
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.stageGroup);
    if (this.ownsLights) {
      this.scene.remove(this.keyLight);
      this.scene.remove(this.rimLight);
      this.scene.remove(this.hemiLight);
    }
    this.cycloramaGeo.dispose();
    this.cycloramaMat.dispose();
    this.floorGeo.dispose();
    this.floorMat.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.gridHelper.geometry.dispose();
    const gm = this.gridHelper.material;
    if (Array.isArray(gm)) gm.forEach((m) => m.dispose());
    else gm.dispose();
  }
}
