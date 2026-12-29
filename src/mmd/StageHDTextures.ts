import * as THREE from 'three';
import modularMarbleUrl from '../assets/images/modular_marble_floor_1798051382856.webp';
import modularFlutedUrl from '../assets/images/modular_fluted_wall_1798051385636.webp';
import modularTerrazzoUrl from '../assets/images/modular_terrazzo_slate_1798051385770.webp';
import kawaiiTerrazzoUrl from '../assets/images/kawaii_pearl_terrazzo_1798051385193.webp';
import kawaiiPorcelainUrl from '../assets/images/kawaii_fluted_porcelain_1798051385218.webp';
import kawaiiShinkaiSkyUrl from '../assets/images/kawaii_shinkai_sky_1798051385831.webp';

export type StageHDTextureId =
  | 'modular_nero_marble'
  | 'modular_smoked_oak'
  | 'modular_tokyo_terrazzo'
  | 'kawaii_pearl_terrazzo'
  | 'kawaii_fluted_porcelain';

export interface StageHDTextureSet {
  id: StageHDTextureId;
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  ready: boolean;
}

interface TextureSpec {
  url: string;
  normalStrength: number;
  roughBase: number;
  roughContrast: number;
  invertRoughness: boolean;
  defaultRepeat: [number, number];
}

const TEXTURE_SPECS: Record<StageHDTextureId, TextureSpec> = {
  modular_nero_marble: {
    url: modularMarbleUrl,
    normalStrength: 1.65,
    roughBase: 0.14,
    roughContrast: 0.42,
    invertRoughness: true,
    defaultRepeat: [4, 4],
  },
  modular_smoked_oak: {
    url: modularFlutedUrl,
    normalStrength: 3.1,
    roughBase: 0.48,
    roughContrast: 0.36,
    invertRoughness: true,
    defaultRepeat: [8, 1],
  },
  modular_tokyo_terrazzo: {
    url: modularTerrazzoUrl,
    normalStrength: 2.15,
    roughBase: 0.30,
    roughContrast: 0.44,
    invertRoughness: true,
    defaultRepeat: [4, 4],
  },
  kawaii_pearl_terrazzo: {
    url: kawaiiTerrazzoUrl,
    normalStrength: 1.55,
    roughBase: 0.16,
    roughContrast: 0.38,
    invertRoughness: true,
    defaultRepeat: [4, 4],
  },
  kawaii_fluted_porcelain: {
    url: kawaiiPorcelainUrl,
    normalStrength: 2.65,
    roughBase: 0.22,
    roughContrast: 0.34,
    invertRoughness: true,
    defaultRepeat: [6, 1],
  },
};

const BASE_CACHE = new Map<StageHDTextureId, StageHDTextureSet>();
const CLONE_CACHE = new Map<string, StageHDTextureSet>();
const READY_LISTENERS = new Map<StageHDTextureId, Set<() => void>>();

let cachedKawaiiSkyTex: THREE.Texture | null = null;
let cachedKawaiiSkyReady = false;
const SKY_READY_LISTENERS = new Set<() => void>();

function makeFallbackCanvas(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 4;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 4, 4);
  }
  return c;
}

function makeFlatNormalTexture(): THREE.CanvasTexture {
  const c = makeFallbackCanvas('#8080ff');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeFlatRoughTexture(): THREE.CanvasTexture {
  const c = makeFallbackCanvas('#666666');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates crisp 512x512 tangent-space Sobel normal + luminance-tuned roughness maps
 * from a loaded albedo image on an offscreen canvas (computed once and cached globally).
 */
function deriveNormalAndRoughness(
  img: HTMLImageElement,
  spec: TextureSpec
): { normalCanvas: HTMLCanvasElement; roughCanvas: HTMLCanvasElement } {
  const size = 512;
  const src = document.createElement('canvas');
  src.width = size;
  src.height = size;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;

  if (!sctx) return { normalCanvas, roughCanvas };

  sctx.drawImage(img, 0, 0, size, size);
  let pixels: Uint8ClampedArray;
  try {
    pixels = sctx.getImageData(0, 0, size, size).data;
  } catch {
    return { normalCanvas, roughCanvas };
  }

  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    // Perceptual luminance
    height[i] = (pixels[o] * 0.299 + pixels[o + 1] * 0.587 + pixels[o + 2] * 0.114) / 255;
  }

  const nctx = normalCanvas.getContext('2d');
  const rctx = roughCanvas.getContext('2d');
  if (!nctx || !rctx) return { normalCanvas, roughCanvas };

  const nImg = nctx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const nData = nImg.data;
  const rData = rImg.data;
  const str = spec.normalStrength;

  const sample = (x: number, y: number) => {
    const wx = (x + size) % size;
    const wy = (y + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const h = height[idx];

      // 3x3 Sobel gradient (seamless wrap)
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);
      const nx = -dX * str;
      const ny = -dY * str;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      const o = idx * 4;
      nData[o] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      nData[o + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      nData[o + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      nData[o + 3] = 255;

      // Grooves & darker recesses get slightly rougher; polished stone/brass veins get glossier
      const rawR = spec.invertRoughness ? 1.0 - h : h;
      const roughVal = THREE.MathUtils.clamp(spec.roughBase + (rawR - 0.5) * spec.roughContrast + 0.14, 0.06, 0.96);
      const rb = Math.round(roughVal * 255);
      rData[o] = rb;
      rData[o + 1] = rb;
      rData[o + 2] = rb;
      rData[o + 3] = 255;
    }
  }

  nctx.putImageData(nImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  return { normalCanvas, roughCanvas };
}

function getFallbackHex(id: StageHDTextureId): string {
  switch (id) {
    case 'modular_nero_marble':
      return '#1a191c';
    case 'modular_smoked_oak':
      return '#262326';
    case 'modular_tokyo_terrazzo':
      return '#484a50';
    case 'kawaii_pearl_terrazzo':
      return '#f3ebf0';
    case 'kawaii_fluted_porcelain':
      return '#f5e8ee';
  }
}

function ensureBaseTextureSet(id: StageHDTextureId, maxAniso: number): StageHDTextureSet {
  const existing = BASE_CACHE.get(id);
  if (existing) return existing;

  const spec = TEXTURE_SPECS[id];
  const safeAniso = Math.max(1, Math.min(8, Math.floor(maxAniso || 2)));

  const placeholderMap = new THREE.CanvasTexture(makeFallbackCanvas(getFallbackHex(id)));
  placeholderMap.colorSpace = THREE.SRGBColorSpace;
  placeholderMap.wrapS = THREE.RepeatWrapping;
  placeholderMap.wrapT = THREE.RepeatWrapping;

  const entry: StageHDTextureSet = {
    id,
    map: placeholderMap,
    normalMap: makeFlatNormalTexture(),
    roughnessMap: makeFlatRoughTexture(),
    ready: false,
  };
  BASE_CACHE.set(id, entry);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = safeAniso;
    tex.needsUpdate = true;

    const { normalCanvas, roughCanvas } = deriveNormalAndRoughness(img, spec);
    const nTex = new THREE.CanvasTexture(normalCanvas);
    nTex.colorSpace = THREE.NoColorSpace;
    nTex.wrapS = THREE.RepeatWrapping;
    nTex.wrapT = THREE.RepeatWrapping;
    nTex.generateMipmaps = true;
    nTex.minFilter = THREE.LinearMipmapLinearFilter;
    nTex.magFilter = THREE.LinearFilter;
    nTex.anisotropy = safeAniso;
    nTex.needsUpdate = true;

    const rTex = new THREE.CanvasTexture(roughCanvas);
    rTex.colorSpace = THREE.NoColorSpace;
    rTex.wrapS = THREE.RepeatWrapping;
    rTex.wrapT = THREE.RepeatWrapping;
    rTex.generateMipmaps = true;
    rTex.minFilter = THREE.LinearMipmapLinearFilter;
    rTex.magFilter = THREE.LinearFilter;
    rTex.anisotropy = safeAniso;
    rTex.needsUpdate = true;

    entry.map.dispose();
    entry.normalMap.dispose();
    entry.roughnessMap.dispose();
    entry.map = tex;
    entry.normalMap = nTex;
    entry.roughnessMap = rTex;
    entry.ready = true;

    // Update any cached repeat clones so materials swap seamlessly without memory spikes
    for (const [ck, clone] of CLONE_CACHE.entries()) {
      if (clone.id !== id) continue;
      const parts = ck.split(':');
      const rx = parseFloat(parts[1]) || spec.defaultRepeat[0];
      const ry = parseFloat(parts[2]) || spec.defaultRepeat[1];
      clone.map.dispose();
      clone.normalMap.dispose();
      clone.roughnessMap.dispose();

      clone.map = tex.clone();
      clone.map.repeat.set(rx, ry);
      clone.map.needsUpdate = true;

      clone.normalMap = nTex.clone();
      clone.normalMap.repeat.set(rx, ry);
      clone.normalMap.needsUpdate = true;

      clone.roughnessMap = rTex.clone();
      clone.roughnessMap.repeat.set(rx, ry);
      clone.roughnessMap.needsUpdate = true;

      clone.ready = true;
    }

    const listeners = READY_LISTENERS.get(id);
    if (listeners) {
      listeners.forEach((fn) => fn());
      listeners.clear();
    }
  };
  img.src = spec.url;

  return entry;
}

/**
 * Returns a cached HD PBR texture set tuned for the given repeat factors.
 * Never dispose these returned textures manually — they are shared singletons.
 */
export function getStageHDTextureSet(
  id: StageHDTextureId,
  repeatX: number,
  repeatY: number,
  maxAniso = 4,
  onReady?: () => void
): StageHDTextureSet {
  const base = ensureBaseTextureSet(id, maxAniso);
  if (!base.ready && onReady) {
    let set = READY_LISTENERS.get(id);
    if (!set) {
      set = new Set();
      READY_LISTENERS.set(id, set);
    }
    set.add(onReady);
  }

  const rx = Math.max(0.25, Math.round(repeatX * 4) / 4);
  const ry = Math.max(0.25, Math.round(repeatY * 4) / 4);
  const key = `${id}:${rx}:${ry}`;
  const existing = CLONE_CACHE.get(key);
  if (existing) {
    return existing;
  }

  const map = base.map.clone();
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(rx, ry);
  map.anisotropy = Math.max(1, Math.min(8, Math.floor(maxAniso || 2)));
  map.needsUpdate = true;

  const normalMap = base.normalMap.clone();
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(rx, ry);
  normalMap.anisotropy = Math.max(1, Math.min(8, Math.floor(maxAniso || 2)));
  normalMap.needsUpdate = true;

  const roughnessMap = base.roughnessMap.clone();
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(rx, ry);
  roughnessMap.anisotropy = Math.max(1, Math.min(8, Math.floor(maxAniso || 2)));
  roughnessMap.needsUpdate = true;

  const entry: StageHDTextureSet = {
    id,
    map,
    normalMap,
    roughnessMap,
    ready: base.ready,
  };
  CLONE_CACHE.set(key, entry);
  return entry;
}

/**
 * Loads & caches the panoramic Makoto Shinkai twilight sakura sky texture.
 * Never dispose this texture manually — it is shared globally.
 */
export function getKawaiiShinkaiSkyTexture(
  maxAniso = 4,
  onReady?: () => void
): { texture: THREE.Texture; ready: boolean } {
  if (cachedKawaiiSkyTex) {
    if (!cachedKawaiiSkyReady && onReady) {
      SKY_READY_LISTENERS.add(onReady);
    }
    return { texture: cachedKawaiiSkyTex, ready: cachedKawaiiSkyReady };
  }

  if (onReady) SKY_READY_LISTENERS.add(onReady);

  const fallback = new THREE.CanvasTexture(makeFallbackCanvas('#8ea0d8'));
  fallback.colorSpace = THREE.SRGBColorSpace;
  fallback.wrapS = THREE.RepeatWrapping;
  fallback.wrapT = THREE.ClampToEdgeWrapping;
  cachedKawaiiSkyTex = fallback;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.max(1, Math.min(4, Math.floor(maxAniso || 2)));
    tex.needsUpdate = true;

    cachedKawaiiSkyTex?.dispose();
    cachedKawaiiSkyTex = tex;
    cachedKawaiiSkyReady = true;

    SKY_READY_LISTENERS.forEach((fn) => fn());
    SKY_READY_LISTENERS.clear();
  };
  img.src = kawaiiShinkaiSkyUrl;

  return { texture: cachedKawaiiSkyTex, ready: false };
}

/** Warm-preloads all stage HD textures asynchronously during idle time. */
export function preloadStageHDTextures(maxAniso = 2) {
  ensureBaseTextureSet('modular_nero_marble', maxAniso);
  ensureBaseTextureSet('modular_smoked_oak', maxAniso);
  ensureBaseTextureSet('modular_tokyo_terrazzo', maxAniso);
  ensureBaseTextureSet('kawaii_pearl_terrazzo', maxAniso);
  ensureBaseTextureSet('kawaii_fluted_porcelain', maxAniso);
  getKawaiiShinkaiSkyTexture(maxAniso);
}
