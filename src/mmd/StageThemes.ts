import {
  CrowdSilhouetteConfig,
  DEFAULT_STAGE_PROPERTIES,
  ExperimentalSettings,
  FloorGroundingConfig,
  StageAdvancedConfig,
  StageAutoLuminousConfig,
  StageFloorReflectionConfig,
  StagePropTransformConfig,
  StageThemeConfig,
} from '../types';
import { detectIsMobileRuntime } from './mmdCommon';

export type ShowcasePresetId =
  | 'obsidian_studio'
  | 'charcoal_studio'
  | 'neutral_gray'
  | 'soft_white'
  | 'midnight_slate'
  | 'crimson_noir';

export interface ShowcaseBackgroundPreset {
  id: ShowcasePresetId;
  label: string;
  subtitle: string;
  bgTop: string;
  bgHorizon: string;
  floorColor: string;
  rimColor: string;
  keyColor: string;
  hemiSky: string;
  hemiGround: string;
  keyIntensity: number;
  rimIntensity: number;
  hemiIntensity: number;
  floorRoughness: number;
  floorMetalness: number;
  ringVisible: boolean;
  ringColor: string;
  gridVisible: boolean;
  keyLightWarmth: number;
  swatch: string;
}

/**
 * Clean, zero-lag studio cyclorama backgrounds crafted specifically for
 * smooth 60fps model dancing showcases with flattering 3-point lighting.
 */
export const SHOWCASE_BACKGROUND_PRESETS: readonly ShowcaseBackgroundPreset[] = [
  {
    id: 'obsidian_studio',
    label: 'Obsidian Black',
    subtitle: 'Pure dark studio · white key & soft rim',
    bgTop: '#040406',
    bgHorizon: '#101014',
    floorColor: '#0c0c10',
    rimColor: '#ffffff',
    keyColor: '#fff9f5',
    hemiSky: '#d4d8e2',
    hemiGround: '#1a1a22',
    keyIntensity: 1.42,
    rimIntensity: 1.15,
    hemiIntensity: 0.56,
    floorRoughness: 0.62,
    floorMetalness: 0.08,
    ringVisible: true,
    ringColor: '#ff1744',
    gridVisible: false,
    keyLightWarmth: 0.42,
    swatch: 'linear-gradient(160deg, #050507 0%, #17171d 100%)',
  },
  {
    id: 'crimson_noir',
    label: 'Crimson Noir',
    subtitle: 'Matte black · laser red showcase rim',
    bgTop: '#050204',
    bgHorizon: '#1a060b',
    floorColor: '#0a0507',
    rimColor: '#ff1744',
    keyColor: '#fff6f6',
    hemiSky: '#e8dce0',
    hemiGround: '#240910',
    keyIntensity: 1.45,
    rimIntensity: 1.38,
    hemiIntensity: 0.52,
    floorRoughness: 0.55,
    floorMetalness: 0.14,
    ringVisible: true,
    ringColor: '#ff1744',
    gridVisible: false,
    keyLightWarmth: 0.48,
    swatch: 'linear-gradient(160deg, #050204 0%, #3d0715 100%)',
  },
  {
    id: 'charcoal_studio',
    label: 'Studio Charcoal',
    subtitle: 'Balanced dark gray · clear silhouette',
    bgTop: '#111216',
    bgHorizon: '#23252c',
    floorColor: '#1a1c22',
    rimColor: '#eef2ff',
    keyColor: '#ffffff',
    hemiSky: '#e5e7eb',
    hemiGround: '#2a2c34',
    keyIntensity: 1.36,
    rimIntensity: 0.96,
    hemiIntensity: 0.62,
    floorRoughness: 0.68,
    floorMetalness: 0.06,
    ringVisible: true,
    ringColor: '#ffffff',
    gridVisible: false,
    keyLightWarmth: 0.36,
    swatch: 'linear-gradient(160deg, #111216 0%, #2a2d36 100%)',
  },
  {
    id: 'neutral_gray',
    label: 'Neutral Gray',
    subtitle: 'True-color studio backdrop & soft fill',
    bgTop: '#2c2f36',
    bgHorizon: '#4b4f58',
    floorColor: '#3a3d45',
    rimColor: '#ffffff',
    keyColor: '#fffdf9',
    hemiSky: '#f4f4f5',
    hemiGround: '#40434c',
    keyIntensity: 1.28,
    rimIntensity: 0.78,
    hemiIntensity: 0.72,
    floorRoughness: 0.76,
    floorMetalness: 0.04,
    ringVisible: false,
    ringColor: '#ffffff',
    gridVisible: false,
    keyLightWarmth: 0.35,
    swatch: 'linear-gradient(160deg, #2c2f36 0%, #585c66 100%)',
  },
  {
    id: 'soft_white',
    label: 'Soft White',
    subtitle: 'Bright cyclorama · crisp beauty lighting',
    bgTop: '#cfd2d8',
    bgHorizon: '#f2f3f5',
    floorColor: '#e4e5e8',
    rimColor: '#ffffff',
    keyColor: '#ffffff',
    hemiSky: '#ffffff',
    hemiGround: '#b6bac2',
    keyIntensity: 1.18,
    rimIntensity: 0.62,
    hemiIntensity: 0.78,
    floorRoughness: 0.78,
    floorMetalness: 0.02,
    ringVisible: false,
    ringColor: '#111114',
    gridVisible: false,
    keyLightWarmth: 0.28,
    swatch: 'linear-gradient(160deg, #cfd2d8 0%, #f5f5f7 100%)',
  },
  {
    id: 'midnight_slate',
    label: 'Midnight Slate',
    subtitle: 'Deep blue-black · cool rim separation',
    bgTop: '#06080f',
    bgHorizon: '#141928',
    floorColor: '#0c101a',
    rimColor: '#dbeafe',
    keyColor: '#f8fafc',
    hemiSky: '#dbeafe',
    hemiGround: '#1a2236',
    keyIntensity: 1.40,
    rimIntensity: 1.12,
    hemiIntensity: 0.56,
    floorRoughness: 0.60,
    floorMetalness: 0.10,
    ringVisible: true,
    ringColor: '#ffffff',
    gridVisible: false,
    keyLightWarmth: 0.20,
    swatch: 'linear-gradient(160deg, #06080f 0%, #1d253b 100%)',
  },
];

export function getShowcasePreset(id?: string | null): ShowcaseBackgroundPreset {
  if (!id) return SHOWCASE_BACKGROUND_PRESETS[0];
  return (
    SHOWCASE_BACKGROUND_PRESETS.find((p) => p.id === id) ?? SHOWCASE_BACKGROUND_PRESETS[0]
  );
}

/**
 * Legacy compatibility stub retained solely so StageBuilder.ts compiles cleanly
 * without shipping any built-in theme palettes.
 */
export const ALL_STAGE_THEMES: StageThemeConfig[] = [
  {
    themeId: 1,
    name: 'Obsidian Black',
    primaryColor: '#ff1744',
    secondaryColor: '#ffffff',
    floorColor: '#0c0c10',
    fogColor: '#0a0a0e',
    particleType: 'star',
    particleSize: 0.8,
    particleSpeed: 0.5,
    particleGlow: 0.7,
  },
];

export const DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG: StageAutoLuminousConfig = {
  enabled: true,
  intensity: 1.15,
  powerThreshold: 100,
  powerCurve: 1.0,
  saturation: 1.22,
  ambientBoost: 1.08,
  diffuseTintMix: 1.0,
  sphereMapStrength: 1.0,
  toonShadowLift: 0.38,
  stageExposure: 1.02,
  stageMorphSpeed: 1.0,
  vmdLightStrength: 1.0,
  stageShadowReceive: true,
  fallbackNeonDetect: true,
  stageScale: 1.0,
  stageOffsetY: 0.0,
  preserveOriginalColors: true,
  neutralLightBalance: 1.0,
  xEmissiveFidelity: 1.0,
  doubleSidedStage: false,
  stageColorSaturation: 1.12,
  stageContrast: 1.0,
  neonAmplifier: 1.02,
  antiWhitePreserve: 0.85,
  stageBloomBoost: 1.12,
  stageBloomSpread: 0.72,
  allowSkyOverlay: false,
  allowParticleOverlay: false,
  allowFloorFogOverlay: false,
  autoGroundStairs: true,
  stairMaxClimb: 1.65,
  stairStepSmoothness: 14.0,
  objectLuminousEnabled: false,
  objectLuminousIntensity: 0.85,
  objectLuminousThreshold: 0.24,
  objectLuminousSaturation: 1.18,
  objectLuminousTarget: 'stage',
};

const isMobileStageViewport = detectIsMobileRuntime();

// Off by default so the scene renders ONCE per frame (major 60fps boost on mobile GPUs).
// Users can still toggle mirror reflection on inside Custom Stages if desired.
export const DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG: StageFloorReflectionConfig = {
  enabled: false,
  opacity: 0.44,
  fresnelPower: 1.55,
  heightFade: 2.6,
  blurRadius: 0.34,
  tintColor: '#ffffff',
  brightness: 1.06,
  saturation: 1.12,
  floorOffsetY: 0.008,
  autoMatchStageFloor: true,
  reflectionRadius: 16.0,
  edgeFeather: 0.14,
  resolutionScale: isMobileStageViewport ? 0.85 : 0.90,
  halfRateMobile: isMobileStageViewport,
  hideMirrorProxyQuads: true,
};

export const DEFAULT_STAGE_PROP_CONFIG: StagePropTransformConfig = {
  elevationY: 0.0,
  scale: 1.0,
  scaleX: 1.0,
  scaleY: 1.0,
  scaleZ: 1.0,
  offsetX: 0.0,
  offsetZ: 0.0,
  rotationY: 0.0,
  rotationX: 0.0,
  rotationZ: 0.0,
  billboardMode: 'fixed',
  emissiveBoost: 1.0,
  doubleSided: true,
  opacity: 1.0,
};

export const DEFAULT_STAGE_ADVANCED_CONFIG: StageAdvancedConfig = {
  stageMode: 'kawaii360',
  modularVariant: 'classic_room',
  kawaiiBackdrop: 'obsidian',
  kawaiiFloorFog: false,
  kawaiiProperties: {
    ...DEFAULT_STAGE_PROPERTIES,
    moodPresetId: 'obsidian_studio',
    floorAmbient: 0.56,
    spotlightIntensity: 1.0,
    neonGlow: 0.9,
    keyLightWarmth: 0.42,
    floorGlossiness: 0.38,
    floorPattern: 'clean',
    daisVisible: true,
    customTintEnabled: false,
    customNeonColor: '#ff1744',
    floorTintEnabled: false,
    floorCustomColor: '#0c0c10',
    skyTintEnabled: false,
    skyCustomTopColor: '#040406',
    skyCustomHorizonColor: '#101014',
    propsVisible: true,
    fogDensity: 0.0,
    particleDensity: 0.0,
  },
  stageAutoLuminous: { ...DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG },
  floorReflection: { ...DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG },
  stagePropTransform: { ...DEFAULT_STAGE_PROP_CONFIG },
  tvScreenMode: 'live',
  tvScreenFit: 'cover',
  floorEnabled: true,
  ceilingEnabled: false,
  wallEnabled: false,
  floorShape: 'circle',
  floorType: 'slate',
  floorSize: 12.0,
  wallHeight: 5.0,
  ceilingHeight: 5.5,
  wallOpacity: 0.0,
  ceilingOpacity: 0.0,
  reflectiveReflection: 0.0,
  neonOutlines: false,
  outlineIntensity: 0.0,
  grooveFog: false,
  fogDensity: 0.0,
  themeIndex: 0,
  customColorsEnabled: false,
  primaryColor: '#ff1744',
  secondaryColor: '#ffffff',
  floorColor: '#0c0c10',
  fogColor: '#08080c',
  particleTypeOverride: 'star',
  particleSize: 0.8,
  particleSpeed: 0.5,
  particleGlow: 0.6,
  particleCount: 0,
  wallStyle: 'solid_matte',
  ceilingStyle: 'solid_soft',
  trimStyle: 'off',
  accentMetal: 'obsidian',
  envMood: 'midnight',
  plinthEnabled: false,
  plinthRadius: 2.0,
  plinthHeight: 0.06,
  particleMotion: 'float',
  wallColor: '#0c0c10',
  columnCount: 0,
  coveLightIntensity: 0.0,
  floorGlossiness: 0.38,
  wallDetailStrength: 0.0,
  ceilingRibDepth: 0.0,
  specularEnvStrength: 0.6,
  gallerySpotsIntensity: 0.0,
};

export const DEFAULT_CROWD_CONFIG: CrowdSilhouetteConfig = {
  enabled: false,
  outlineNeonOnly: false,
  backgroundOpacity: 0.85,
  count: 24,
  cheerSpeed: 1.0,
};

export const DEFAULT_EXPERIMENTAL_SETTINGS: ExperimentalSettings = {
  bloomEnabled: false,
  bloomIntensity: 0.62,
  bloomRadius: 0.48,
  bloomThreshold: 0.62,
  bloomSoftKnee: 0.48,
  bloomClamp: 2.0,
  bloomSaturation: 1.2,
  bloomScatterMix: 0.34,
  bloomFloorReaction: 1.0,
  bloomModelPreserve: 0.52,
  bloomTintMix: 0.16,
  bloomTint: '#ff1744',
  bloomTarget: 'scene',
  bloomBodyPart: 'all',
  motionBlurEnabled: false,
  motionBlurStrength: 0.85,
  motionBlurTarget: 'model',
  motionBlurBodyPart: 'all',
  motionBlurModelReact: 1.45,
  motionBlurCameraReact: 0.6,
  motionBlurShutterAngle: 0.72,
  motionBlurTrailBleed: 0.45,
  motionBlurMaxRadius: 0.032,
  motionBlurThreshold: 0.0014,
  motionBlurLimbFalloff: 0.28,
  motionBlurTrailFade: 0.52,
  motionBlurEdgeProtect: 0.58,
  motionBlurSamples: 6,
};

export const DEFAULT_FLOOR_GROUNDING_CONFIG: FloorGroundingConfig = {
  enabled: true,
  autoFloorY: true,
  manualFloorY: 0.0,
  footMargin: 0.006,
  pelvisSitMargin: 0.055,
  kneeMargin: 0.045,
  handMargin: 0.025,
  preventHandsClip: true,
  preventHeadClip: true,
  sinkTolerance: 0.008,
  riseSmoothness: 14,
  maxAutoLift: 0.85,
};

function clampFg(v: unknown, min: number, max: number, fb: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fb;
}

export function sanitizeFloorGroundingConfig(
  raw?: Partial<FloorGroundingConfig> | null,
  fallback: FloorGroundingConfig = DEFAULT_FLOOR_GROUNDING_CONFIG
): FloorGroundingConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    autoFloorY: typeof raw.autoFloorY === 'boolean' ? raw.autoFloorY : fallback.autoFloorY,
    manualFloorY: clampFg(raw.manualFloorY, -1.0, 1.5, fallback.manualFloorY),
    footMargin: clampFg(raw.footMargin, -0.05, 0.15, fallback.footMargin),
    pelvisSitMargin: clampFg(raw.pelvisSitMargin, 0.0, 0.25, fallback.pelvisSitMargin),
    kneeMargin: clampFg(raw.kneeMargin, 0.0, 0.18, fallback.kneeMargin),
    handMargin: clampFg(raw.handMargin, 0.0, 0.15, fallback.handMargin),
    preventHandsClip:
      typeof raw.preventHandsClip === 'boolean' ? raw.preventHandsClip : fallback.preventHandsClip,
    preventHeadClip:
      typeof raw.preventHeadClip === 'boolean' ? raw.preventHeadClip : fallback.preventHeadClip,
    sinkTolerance: clampFg(raw.sinkTolerance, 0.0, 0.06, fallback.sinkTolerance),
    riseSmoothness: clampFg(raw.riseSmoothness, 4, 40, fallback.riseSmoothness),
    maxAutoLift: clampFg(raw.maxAutoLift, 0.15, 1.5, fallback.maxAutoLift),
  };
}
