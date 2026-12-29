import * as THREE from 'three';

import fabricNormalUrl from '../assets/images/mat_fabric_normal.webp';
import fabricBumpUrl from '../assets/images/mat_fabric_bump.webp';
import leatherNormalUrl from '../assets/images/mat_leather_normal.webp';
import leatherBumpUrl from '../assets/images/mat_leather_bump.webp';
import hairBumpUrl from '../assets/images/mat_hair_bump.webp';
import skinBumpUrl from '../assets/images/mat_skin_bump.webp';
import sweatDropUrl from '../assets/images/mat_sweat_drop.webp';

export type MaterialMapsPresetId = 'off' | 'subtle' | 'crisp' | 'detail' | 'custom';

export type MaterialSurfaceOverride = 'auto' | 'fabric' | 'leather';

export interface MaterialMapsConfig {
  // Basic controls (10)
  enabled: boolean;
  presetId: MaterialMapsPresetId;
  surfaceMode: MaterialSurfaceOverride;
  globalStrength: number;
  fabricNormalStrength: number;
  leatherStrength: number;
  hairStrandStrength: number;
  skinDetailStrength: number;
  sweatStrength: number;
  sweatDewFilm: number;
  sweatPattern: number;
  surfaceMatte: number;
  // Advanced controls (13)
  useTriplanar: boolean;
  triplanarSmoothness: number;
  distanceRetention: number;
  fabricBumpStrength: number;
  fabricTileScale: number;
  leatherTileScale: number;
  hairTileScale: number;
  skinTileScale: number;
  sweatTileScale: number;
  sweatFlowSpeed: number;
  sweatFaceScale: number;
  roughnessVariation: number;
  specularBreakup: number;
  faceDetailScale: number;
  flipNormalGreen: boolean;
}

export const MATERIAL_MAPS_PRESETS: Record<
  Exclude<MaterialMapsPresetId, 'custom'>,
  MaterialMapsConfig
> = {
  off: {
    enabled: false,
    presetId: 'off',
    surfaceMode: 'auto',
    globalStrength: 0.0,
    fabricNormalStrength: 0.52,
    leatherStrength: 1.05,
    hairStrandStrength: 1.28,
    skinDetailStrength: 0.34,
    sweatStrength: 0.0,
    sweatDewFilm: 0.0,
    sweatPattern: 0.74,
    surfaceMatte: 0.0,
    useTriplanar: true,
    triplanarSmoothness: 0.78,
    distanceRetention: 0.55,
    fabricBumpStrength: 0.36,
    fabricTileScale: 22,
    leatherTileScale: 16,
    hairTileScale: 6.0,
    skinTileScale: 15,
    sweatTileScale: 7.5,
    sweatFlowSpeed: 0.16,
    sweatFaceScale: 0.12,
    roughnessVariation: 0.60,
    specularBreakup: 0.58,
    faceDetailScale: 0.10,
    flipNormalGreen: false,
  },
  subtle: {
    enabled: true,
    presetId: 'subtle',
    surfaceMode: 'auto',
    globalStrength: 0.68,
    fabricNormalStrength: 0.38,
    leatherStrength: 0.80,
    hairStrandStrength: 0.90,
    skinDetailStrength: 0.22,
    sweatStrength: 0.38,
    sweatDewFilm: 0.24,
    sweatPattern: 0.58,
    surfaceMatte: 0.42,
    useTriplanar: true,
    triplanarSmoothness: 0.78,
    distanceRetention: 0.42,
    fabricBumpStrength: 0.26,
    fabricTileScale: 24,
    leatherTileScale: 18,
    hairTileScale: 6.5,
    skinTileScale: 17,
    sweatTileScale: 8.5,
    sweatFlowSpeed: 0.12,
    sweatFaceScale: 0.08,
    roughnessVariation: 0.46,
    specularBreakup: 0.44,
    faceDetailScale: 0.07,
    flipNormalGreen: false,
  },
  crisp: {
    enabled: true,
    presetId: 'crisp',
    surfaceMode: 'auto',
    globalStrength: 1.0,
    fabricNormalStrength: 0.52,
    leatherStrength: 1.05,
    hairStrandStrength: 1.28,
    skinDetailStrength: 0.34,
    sweatStrength: 0.68,
    sweatDewFilm: 0.42,
    sweatPattern: 0.78,
    surfaceMatte: 0.58,
    useTriplanar: true,
    triplanarSmoothness: 0.78,
    distanceRetention: 0.55,
    fabricBumpStrength: 0.36,
    fabricTileScale: 22,
    leatherTileScale: 16,
    hairTileScale: 6.0,
    skinTileScale: 15,
    sweatTileScale: 7.0,
    sweatFlowSpeed: 0.0,
    sweatFaceScale: 0.10,
    roughnessVariation: 0.60,
    specularBreakup: 0.58,
    faceDetailScale: 0.10,
    flipNormalGreen: false,
  },
  detail: {
    enabled: true,
    presetId: 'detail',
    surfaceMode: 'auto',
    globalStrength: 1.28,
    fabricNormalStrength: 0.76,
    leatherStrength: 1.35,
    hairStrandStrength: 1.55,
    skinDetailStrength: 0.52,
    sweatStrength: 1.05,
    sweatDewFilm: 0.62,
    sweatPattern: 0.72,
    surfaceMatte: 0.70,
    useTriplanar: true,
    triplanarSmoothness: 0.82,
    distanceRetention: 0.75,
    fabricBumpStrength: 0.52,
    fabricTileScale: 19,
    leatherTileScale: 13,
    hairTileScale: 5.0,
    skinTileScale: 12,
    sweatTileScale: 6.0,
    sweatFlowSpeed: 0.0,
    sweatFaceScale: 0.16,
    roughnessVariation: 0.76,
    specularBreakup: 0.72,
    faceDetailScale: 0.16,
    flipNormalGreen: false,
  },
};

export const DEFAULT_MATERIAL_MAPS_CONFIG: MaterialMapsConfig = {
  ...MATERIAL_MAPS_PRESETS.crisp,
};

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
}

export function sanitizeMaterialMapsConfig(
  raw: unknown,
  fallback: MaterialMapsConfig = DEFAULT_MATERIAL_MAPS_CONFIG
): MaterialMapsConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const r = raw as Partial<MaterialMapsConfig>;
  const validPresets: readonly MaterialMapsPresetId[] = ['off', 'subtle', 'crisp', 'detail', 'custom'];
  const validModes: readonly MaterialSurfaceOverride[] = ['auto', 'fabric', 'leather'];
  const presetId =
    typeof r.presetId === 'string' && validPresets.includes(r.presetId as MaterialMapsPresetId)
      ? (r.presetId as MaterialMapsPresetId)
      : fallback.presetId;
  const surfaceMode =
    typeof r.surfaceMode === 'string' && validModes.includes(r.surfaceMode as MaterialSurfaceOverride)
      ? (r.surfaceMode as MaterialSurfaceOverride)
      : fallback.surfaceMode;

  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : fallback.enabled,
    presetId,
    surfaceMode,
    globalStrength: clampNum(r.globalStrength, 0, 2.0, fallback.globalStrength),
    fabricNormalStrength: clampNum(r.fabricNormalStrength, 0, 2.0, fallback.fabricNormalStrength),
    leatherStrength: clampNum(r.leatherStrength, 0, 2.0, fallback.leatherStrength),
    hairStrandStrength: clampNum(r.hairStrandStrength, 0, 2.0, fallback.hairStrandStrength),
    skinDetailStrength: clampNum(r.skinDetailStrength, 0, 2.0, fallback.skinDetailStrength),
    sweatStrength: clampNum(r.sweatStrength, 0, 1.8, fallback.sweatStrength),
    sweatDewFilm: clampNum(r.sweatDewFilm, 0, 1.0, fallback.sweatDewFilm),
    sweatPattern: clampNum(r.sweatPattern, 0, 1.0, fallback.sweatPattern),
    surfaceMatte: clampNum(r.surfaceMatte, 0, 1.0, fallback.surfaceMatte),
    useTriplanar: typeof r.useTriplanar === 'boolean' ? r.useTriplanar : fallback.useTriplanar,
    triplanarSmoothness: clampNum(r.triplanarSmoothness, 0, 1.0, fallback.triplanarSmoothness),
    distanceRetention: clampNum(r.distanceRetention, 0, 1.0, fallback.distanceRetention),
    fabricBumpStrength: clampNum(r.fabricBumpStrength, 0, 2.0, fallback.fabricBumpStrength),
    fabricTileScale: clampNum(r.fabricTileScale, 2, 48, fallback.fabricTileScale),
    leatherTileScale: clampNum(r.leatherTileScale, 2, 48, fallback.leatherTileScale),
    hairTileScale: clampNum(r.hairTileScale, 2, 48, fallback.hairTileScale),
    skinTileScale: clampNum(r.skinTileScale, 4, 72, fallback.skinTileScale),
    sweatTileScale: clampNum(r.sweatTileScale, 2, 24, fallback.sweatTileScale),
    sweatFlowSpeed: clampNum(r.sweatFlowSpeed, 0, 1.5, fallback.sweatFlowSpeed),
    sweatFaceScale: clampNum(r.sweatFaceScale, 0, 1.0, fallback.sweatFaceScale),
    roughnessVariation: clampNum(r.roughnessVariation, 0, 1.0, fallback.roughnessVariation),
    specularBreakup: clampNum(r.specularBreakup, 0, 1.0, fallback.specularBreakup),
    faceDetailScale: clampNum(r.faceDetailScale, 0, 1.0, fallback.faceDetailScale),
    flipNormalGreen:
      typeof r.flipNormalGreen === 'boolean' ? r.flipNormalGreen : fallback.flipNormalGreen,
  };
}

/** Detect leather-like materials by name so boots, gloves, belts, bodysuits & corsets get Leather Grain (while metal pins/chains stay chrome). */
export function isLeatherLikeMaterialName(
  rawName?: string,
  englishName?: string,
  role?: string
): boolean {
  if (role !== 'cloth' && role !== 'accessory') return false;
  const txt = `${rawName || ''} ${englishName || ''}`.toLowerCase();
  if (
    /gold|silver|chrome|iron|steel|brass|metal|buckle|chain|ring|crown|tiara|halo|blade|sword|button|bell|gem|jewel|crystal|glass|金属|金|銀|鉄/.test(
      txt
    )
  ) {
    return false;
  }
  return /leather|boot|shoe|heel|sole|belt|glove|strap|corset|harness|latex|vinyl|pvc|choker|bag|holster|sheath|jacket|coat|biker|stocking|tight|garter|legging|bodysuit|suits?|costume|outfit|bikini|swimsuit|bra|vest|皮|革|衣装|上着|胴|ジャケット|コート|スーツ|ブーツ|靴|ベルト|手袋|コルセット|ハーネス|タイツ|ストッキング/.test(
    txt
  );
}

// =========================================================================
// Lazy Shared GPU Texture Set (ONLY 3 sampler2D slots for Mali-G57 safety!)
//   1. fabricNormal  (512x512 RGB normal, linear)
//   2. leatherNormal (512x512 RGB normal, linear)
//   3. bumpAtlas     (512x512 DataTexture RGBA raw bytes — ZERO premultiplied alpha!)
//      R = Fabric Bump, G = Leather Bump, B = Hair Bump, A = Skin Bump
// =========================================================================
export interface MaterialMapTextureBundle {
  fabricNormal: THREE.Texture;
  leatherNormal: THREE.Texture;
  bumpAtlas: THREE.Texture;
  sweatDrop: THREE.Texture;
  ready: boolean;
}

let neutralNormalTex: THREE.DataTexture | null = null;
let neutralBumpTex: THREE.DataTexture | null = null;
let neutralSweatTex: THREE.DataTexture | null = null;
let cachedBundle: MaterialMapTextureBundle | null = null;
let loadStarted = false;
const loadListeners = new Set<(bundle: MaterialMapTextureBundle) => void>();

export function getNeutralNormalTexture(): THREE.DataTexture {
  if (neutralNormalTex) return neutralNormalTex;
  const tex = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.premultiplyAlpha = false;
  tex.userData.isSharedDummy = true;
  tex.needsUpdate = true;
  neutralNormalTex = tex;
  return tex;
}

export function getNeutralBumpAtlasTexture(): THREE.DataTexture {
  if (neutralBumpTex) return neutralBumpTex;
  const tex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.premultiplyAlpha = false;
  tex.userData.isSharedDummy = true;
  tex.needsUpdate = true;
  neutralBumpTex = tex;
  return tex;
}

export function getNeutralSweatTexture(): THREE.DataTexture {
  if (neutralSweatTex) return neutralSweatTex;
  const tex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.premultiplyAlpha = false;
  tex.userData.isSharedDummy = true;
  tex.needsUpdate = true;
  neutralSweatTex = tex;
  return tex;
}

function getFallbackBundle(): MaterialMapTextureBundle {
  return {
    fabricNormal: getNeutralNormalTexture(),
    leatherNormal: getNeutralNormalTexture(),
    bumpAtlas: getNeutralBumpAtlasTexture(),
    sweatDrop: getNeutralSweatTexture(),
    ready: false,
  };
}

function configureLinearTilingTexture(tex: THREE.Texture, isMobile: boolean): void {
  tex.colorSpace = THREE.NoColorSpace;
  tex.premultiplyAlpha = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = isMobile ? 2 : 4;
  tex.flipY = false;
  tex.userData.isSharedDummy = true;
  tex.needsUpdate = true;
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

/**
 * Extract grayscale height map and zero-center + normalize its contrast around 128
 * so low-variance sources (e.g. subtle leather/skin maps) still yield crisp surface relief
 * without darkening/brightening bias.
 */
function packNormalizedGrayscaleChannel(
  dst: Uint8Array,
  img: HTMLImageElement,
  size: number,
  channelOffset: number,
  targetStd: number,
  scratchCtx: CanvasRenderingContext2D
): void {
  scratchCtx.clearRect(0, 0, size, size);
  scratchCtx.drawImage(img, 0, 0, size, size);
  const src = scratchCtx.getImageData(0, 0, size, size).data;
  const pxCount = size * size;

  let sum = 0;
  for (let p = 0; p < pxCount; p++) {
    sum += src[p * 4];
  }
  const mean = sum / pxCount;

  let sqSum = 0;
  for (let p = 0; p < pxCount; p++) {
    const d = src[p * 4] - mean;
    sqSum += d * d;
  }
  const std = Math.sqrt(sqSum / pxCount);
  const gain = std > 0.25 ? Math.min(28.0, Math.max(1.0, targetStd / std)) : 1.0;

  for (let p = 0; p < pxCount; p++) {
    const v = Math.round(128 + (src[p * 4] - mean) * gain);
    dst[p * 4 + channelOffset] = v < 6 ? 6 : v > 249 ? 249 : v;
  }
}

export function subscribeMaterialMapsLoaded(
  cb: (bundle: MaterialMapTextureBundle) => void
): () => void {
  loadListeners.add(cb);
  return () => {
    loadListeners.delete(cb);
  };
}

export function getSharedMaterialMapTextures(
  enabled: boolean,
  isMobile: boolean
): MaterialMapTextureBundle {
  if (cachedBundle) return cachedBundle;
  if (!enabled) return getFallbackBundle();
  if (loadStarted) return getFallbackBundle();
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return getFallbackBundle();
  }

  loadStarted = true;
  const notifyAll = (bundle: MaterialMapTextureBundle) => {
    for (const cb of loadListeners) {
      try {
        cb(bundle);
      } catch {
        // Ignore listener errors so other slots still receive textures
      }
    }
  };

  Promise.all([
    loadHtmlImage(fabricNormalUrl),
    loadHtmlImage(leatherNormalUrl),
    loadHtmlImage(fabricBumpUrl),
    loadHtmlImage(leatherBumpUrl),
    loadHtmlImage(hairBumpUrl),
    loadHtmlImage(skinBumpUrl),
    loadHtmlImage(sweatDropUrl),
  ])
    .then(([fabNormImg, leaNormImg, fabBumpImg, leaBumpImg, hairBumpImg, skinBumpImg, sweatDropImg]) => {
      const fabricNormal = new THREE.Texture(fabNormImg);
      configureLinearTilingTexture(fabricNormal, isMobile);

      const leatherNormal = new THREE.Texture(leaNormImg);
      configureLinearTilingTexture(leatherNormal, isMobile);

      const sweatDrop = new THREE.Texture(sweatDropImg);
      configureLinearTilingTexture(sweatDrop, isMobile);

      // Pack all 4 normalized bump maps directly into a raw DataTexture RGBA buffer
      // (completely avoids HTML Canvas2D premultiplied-alpha corruption!)
      const size = 512;
      const scratch = document.createElement('canvas');
      scratch.width = size;
      scratch.height = size;
      const sCtx = scratch.getContext('2d', { willReadFrequently: true });

      let bumpAtlas: THREE.Texture;
      if (sCtx) {
        const packed = new Uint8Array(size * size * 4);
        packNormalizedGrayscaleChannel(packed, fabBumpImg, size, 0, 56, sCtx);
        packNormalizedGrayscaleChannel(packed, leaBumpImg, size, 1, 58, sCtx);
        packNormalizedGrayscaleChannel(packed, hairBumpImg, size, 2, 50, sCtx);
        packNormalizedGrayscaleChannel(packed, skinBumpImg, size, 3, 38, sCtx);
        scratch.width = 0;
        scratch.height = 0;

        const dataTex = new THREE.DataTexture(packed, size, size, THREE.RGBAFormat);
        configureLinearTilingTexture(dataTex, isMobile);
        bumpAtlas = dataTex;
      } else {
        bumpAtlas = getNeutralBumpAtlasTexture();
      }

      cachedBundle = {
        fabricNormal,
        leatherNormal,
        bumpAtlas,
        sweatDrop,
        ready: true,
      };
      notifyAll(cachedBundle);
    })
    .catch((err) => {
      console.warn('[MaterialMaps] Failed to load bundled material maps:', err);
      loadStarted = false;
    });

  return getFallbackBundle();
}
