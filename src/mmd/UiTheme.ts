import {
  FreeViewPlayerConfig,
  HudIconAnimStyle,
  NeonAnimStyle,
  UiHudSettings,
  UiThemePresetId,
  WindowSnapMode,
} from '../types';
import { clampNum } from './mmdCommon';

/**
 * Single signature studio theme:
 * Pure Matte Black (#050507) · Crisp White (#ffffff) · Animated Emanating Laser Red Neon (#ff1744)
 * Engineered for maximum contrast and locked 60fps GPU compositing (no heavy backdrop blur overhead).
 */
export const DEFAULT_UI_HUD_SETTINGS: UiHudSettings = {
  presetId: 'crimson_sith',
  textColor: '#ffffff',
  accentColor: '#ff1744',
  secondaryColor: '#ff0033',
  neonGlowColor: '#ff1744',
  textGlow: 0.35,
  textShadowDepth: 0.9,
  neonStrength: 1.5,
  neonLineSpread: 14,
  neonBorderWidth: 1.25,
  borderOpacity: 0.95,
  neonPulseEnabled: true,
  neonAnimStyle: 'breathe_pulse',
  neonPulseSpeed: 1.0,
  neonPulseDepth: 0.72,
  neonDualColorMix: false,
  neonChromaSpeed: 1.0,
  neonCornerGlow: 12,
  neonLineCornerAccent: true,
  neonLaserBarHeight: 1.5,
  neonOrbitIntensity: 1.5,
  panelBgOpacity: 0.92,
  panelBgColor: '#050507',
  panelBlur: 0,
  panelRadius: 10,
  hudScale: 1.0,
  floatingPauseOpacity: 0.96,
  neonPerformanceMode: 'turbo_gpu',
  showTopStats: true,
  windowDraggable: true,
  windowPosX: -1,
  windowPosY: -1,
  windowScale: 0.78,
  windowWidthPx: 328,
  windowMaxHeightPct: 78,
  windowSnapMode: 'top_right',
  windowEdgeSnap: true,
  windowEdgeSnapMargin: 14,
  windowDragOpacity: 0.82,
  windowDragHeaderOnly: true,
  windowCompactMode: false,
  quickHudVisible: true,
  quickFullscreenBtn: true,
  quickScreenshotBtn: true,
  quickCameraModeBtn: true,
  quickResetCamBtn: true,
  quickFullscreenHideUi: false,
  quickFullscreenAutoZen: true,
  quickHudSide: 'left',
  quickHudIconScale: 1.0,
  quickHudButtonGap: 8,
  quickHudBottomOffset: 0,
  quickHudOpacity: 0.96,
  hudIconUniformColor: true,
  hudIconColor: '#ffffff',
  hudIconCoreColor: '#ffffff',
  hudIconBadgeColor: '#ff1744',
  hudIconStrokeWidth: 1.65,
  hudIconGlowIntensity: 1.2,
  hudIconAnimEnabled: true,
  hudIconAnimStyle: 'breathe',
  hudIconAnimSpeed: 1.0,
  hudIconBgPlateOpacity: 0.82,
};

export const DEFAULT_FREE_VIEW_PLAYER_CONFIG: FreeViewPlayerConfig = {
  enabled: true,
  onlyWhenDockCollapsed: false,
  onlyInFree360Cam: false,
  draggable: true,
  interactiveSeek: true,
  showPlayPauseBtn: false,
  posX: 54,
  posY: 91,
  widthPct: 72,
  scale: 1.0,
  lineHeightPx: 3.0,
  dotSizePx: 10,
  dotBloomSizePx: 32,
  lineGlowStrength: 1.55,
  dotBloomIntensity: 1.75,
  lineColor: '#ff1744',
  trackBgColor: '#26080f',
  dotColor: '#ffffff',
  numberColor: '#ffffff',
  numberSizePx: 12,
  opacity: 0.96,
  neonAnimEnabled: true,
  neonAnimSpeed: 1.0,
};

export function sanitizeFreeViewPlayerConfig(
  rawInput: unknown,
  fallback: FreeViewPlayerConfig = DEFAULT_FREE_VIEW_PLAYER_CONFIG
): FreeViewPlayerConfig {
  const raw = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Partial<FreeViewPlayerConfig>;
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    onlyWhenDockCollapsed:
      typeof raw.onlyWhenDockCollapsed === 'boolean' ? raw.onlyWhenDockCollapsed : fallback.onlyWhenDockCollapsed,
    onlyInFree360Cam:
      typeof raw.onlyInFree360Cam === 'boolean' ? raw.onlyInFree360Cam : fallback.onlyInFree360Cam,
    draggable: typeof raw.draggable === 'boolean' ? raw.draggable : fallback.draggable,
    interactiveSeek:
      typeof raw.interactiveSeek === 'boolean' ? raw.interactiveSeek : fallback.interactiveSeek,
    showPlayPauseBtn:
      typeof raw.showPlayPauseBtn === 'boolean' ? raw.showPlayPauseBtn : fallback.showPlayPauseBtn,
    posX: clampNum(raw.posX, 8, 92, fallback.posX),
    posY: clampNum(raw.posY, 6, 94, fallback.posY),
    widthPct: Math.round(clampNum(raw.widthPct, 34, 96, fallback.widthPct)),
    scale: clampNum(raw.scale, 0.7, 1.5, fallback.scale),
    lineHeightPx: clampNum(raw.lineHeightPx, 1.5, 8.0, fallback.lineHeightPx),
    dotSizePx: Math.round(clampNum(raw.dotSizePx, 6, 24, fallback.dotSizePx)),
    dotBloomSizePx: Math.round(clampNum(raw.dotBloomSizePx, 12, 68, fallback.dotBloomSizePx)),
    lineGlowStrength: clampNum(raw.lineGlowStrength, 0, 3.0, fallback.lineGlowStrength),
    dotBloomIntensity: clampNum(raw.dotBloomIntensity, 0, 2.5, fallback.dotBloomIntensity),
    lineColor: (() => {
      const hex = sanitizeHex(raw.lineColor, fallback.lineColor);
      return /^#(00f0ff|38bdf8|67e8f9|06b6d4|22d3ee)$/i.test(hex) ? '#ff1744' : hex;
    })(),
    trackBgColor: (() => {
      const hex = sanitizeHex(raw.trackBgColor, fallback.trackBgColor);
      return /^#(163242|1e293b|0f172a|0d2230)$/i.test(hex) ? '#26080f' : hex;
    })(),
    dotColor: (() => {
      const hex = sanitizeHex(raw.dotColor, fallback.dotColor);
      return /^#(ff2e93|f472b6|ec4899|00f0ff)$/i.test(hex) ? '#ffffff' : hex;
    })(),
    numberColor: (() => {
      const hex = sanitizeHex(raw.numberColor, fallback.numberColor);
      return /^#(00f0ff|38bdf8|67e8f9|ff2e93|a855f7)$/i.test(hex) ? '#ffffff' : hex;
    })(),
    numberSizePx: Math.round(clampNum(raw.numberSizePx, 9, 20, fallback.numberSizePx)),
    opacity: clampNum(raw.opacity, 0.25, 1.0, fallback.opacity),
    neonAnimEnabled:
      typeof raw.neonAnimEnabled === 'boolean'
        ? raw.neonAnimEnabled
        : (fallback.neonAnimEnabled ?? true),
    neonAnimSpeed: clampNum(raw.neonAnimSpeed, 0.25, 3.5, fallback.neonAnimSpeed ?? 1.0),
  };
}

export interface UiThemePresetOption {
  id: UiThemePresetId;
  label: string;
  tagline: string;
  swatch: string;
  secondarySwatch: string;
  patch: Partial<UiHudSettings>;
}

// All legacy multi-color themes removed; single signature Black + White + Animated Emanating Red Neon theme.
export const UI_THEME_PRESETS: readonly UiThemePresetOption[] = [
  {
    id: 'crimson_sith',
    label: 'Obsidian Red',
    tagline: 'Black · White · Emanating Red Neon',
    swatch: '#ff1744',
    secondarySwatch: '#ffffff',
    patch: { ...DEFAULT_UI_HUD_SETTINGS },
  },
];

export const UI_ACCENT_SWATCHES: readonly { label: string; hex: string }[] = [
  { label: 'Laser Red', hex: '#ff1744' },
  { label: 'Crimson', hex: '#ff0033' },
  { label: 'Pure White', hex: '#ffffff' },
];

export const UI_SECONDARY_SWATCHES = UI_ACCENT_SWATCHES;
export const UI_GLOW_SWATCHES = UI_ACCENT_SWATCHES;
export const UI_TEXT_COLOR_SWATCHES: readonly { label: string; hex: string }[] = [
  { label: 'White', hex: '#ffffff' },
  { label: 'Ice White', hex: '#f4f4f5' },
  { label: 'Silver', hex: '#d4d4d8' },
];
export const UI_PANEL_BG_SWATCHES: readonly { label: string; hex: string }[] = [
  { label: 'Pitch Black', hex: '#000000' },
  { label: 'Obsidian', hex: '#050507' },
  { label: 'Carbon', hex: '#0c0c0f' },
];

function sanitizeHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

export function parseHexToRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return fallback;
  return [r, g, b];
}

const VALID_ANIM_STYLES = new Set<NeonAnimStyle>([
  'laser_orbit',
  'electric_sweep',
  'breathe_pulse',
  'cyber_strobe',
  'chroma_cycle',
  'solid_radiant',
]);

const VALID_WINDOW_SNAPS = new Set<WindowSnapMode>([
  'free',
  'top_right',
  'top_left',
  'bottom_right',
  'bottom_left',
  'bottom_sheet',
]);

const VALID_HUD_ICON_STYLES = new Set<HudIconAnimStyle>([
  'breathe',
  'wave_flow',
  'cyber_pulse',
  'solid',
]);

export function sanitizeUiHudSettings(
  raw: Partial<UiHudSettings> | undefined,
  fallback: UiHudSettings = DEFAULT_UI_HUD_SETTINGS
): UiHudSettings {
  if (!raw || typeof raw !== 'object') return { ...fallback };

  const rawStyle = typeof raw.neonAnimStyle === 'string' ? (raw.neonAnimStyle as NeonAnimStyle) : fallback.neonAnimStyle;
  const neonAnimStyle =
    rawStyle === 'chroma_cycle'
      ? 'breathe_pulse'
      : VALID_ANIM_STYLES.has(rawStyle)
        ? rawStyle
        : fallback.neonAnimStyle;

  const rawSnap = typeof raw.windowSnapMode === 'string' ? (raw.windowSnapMode as WindowSnapMode) : undefined;
  const windowSnapMode = rawSnap && VALID_WINDOW_SNAPS.has(rawSnap) ? rawSnap : (fallback.windowSnapMode ?? 'top_right');

  const rawIconAnim =
    typeof raw.hudIconAnimStyle === 'string' ? (raw.hudIconAnimStyle as HudIconAnimStyle) : undefined;
  const hudIconAnimStyle =
    rawIconAnim && VALID_HUD_ICON_STYLES.has(rawIconAnim)
      ? rawIconAnim
      : (fallback.hudIconAnimStyle ?? 'breathe');

  // Force legacy multi-color theme presets or saved cyan/pink accents onto Black / White / Red Neon
  const rawAccentLower = typeof raw.accentColor === 'string' ? raw.accentColor.trim().toLowerCase() : '';
  const isLegacyAccent = /^#(00f0ff|66f7ff|ff4dc4|a855f7|38bdf8|ff2e93|fb7185|34d399|fbbf24)$/.test(rawAccentLower);
  const isLegacyMultiTheme = Boolean((raw.presetId && raw.presetId !== 'crimson_sith') || isLegacyAccent);

  return {
    presetId: 'crimson_sith',
    textColor: isLegacyMultiTheme ? '#ffffff' : sanitizeHex(raw.textColor, '#ffffff'),
    accentColor: isLegacyMultiTheme ? '#ff1744' : sanitizeHex(raw.accentColor, '#ff1744'),
    secondaryColor: '#ff0033',
    neonGlowColor: isLegacyMultiTheme ? '#ff1744' : sanitizeHex(raw.neonGlowColor, '#ff1744'),
    textGlow: clampNum(raw.textGlow, 0, 2.0, fallback.textGlow),
    textShadowDepth: clampNum(raw.textShadowDepth, 0, 2.0, fallback.textShadowDepth),
    neonStrength: clampNum(raw.neonStrength, 0, 3.0, fallback.neonStrength),
    neonLineSpread: clampNum(raw.neonLineSpread, 2, 30, fallback.neonLineSpread ?? 14),
    neonBorderWidth: clampNum(raw.neonBorderWidth, 0.5, 3.5, fallback.neonBorderWidth ?? 1.25),
    borderOpacity: clampNum(raw.borderOpacity, 0.2, 1.0, fallback.borderOpacity),
    neonPulseEnabled: typeof raw.neonPulseEnabled === 'boolean' ? raw.neonPulseEnabled : fallback.neonPulseEnabled,
    neonAnimStyle,
    neonPulseSpeed: clampNum(raw.neonPulseSpeed, 0.2, 3.0, fallback.neonPulseSpeed),
    neonPulseDepth: clampNum(raw.neonPulseDepth, 0.1, 1.0, fallback.neonPulseDepth ?? 0.72),
    neonDualColorMix: false,
    neonChromaSpeed: 1.0,
    neonCornerGlow: clampNum(raw.neonCornerGlow, 0, 22, fallback.neonCornerGlow ?? 12),
    neonLineCornerAccent: typeof raw.neonLineCornerAccent === 'boolean' ? raw.neonLineCornerAccent : true,
    neonLaserBarHeight: clampNum(raw.neonLaserBarHeight, 1.0, 4.0, fallback.neonLaserBarHeight ?? 1.5),
    neonOrbitIntensity: clampNum(raw.neonOrbitIntensity, 0.0, 2.5, fallback.neonOrbitIntensity ?? 1.5),
    panelBgOpacity: clampNum(raw.panelBgOpacity, 0.45, 0.98, fallback.panelBgOpacity),
    panelBgColor: isLegacyMultiTheme ? '#050507' : sanitizeHex(raw.panelBgColor, '#050507'),
    // Keep blur off by default (0) so mobile WebGL stays locked at 60fps
    panelBlur: isLegacyMultiTheme ? 0 : clampNum(raw.panelBlur, 0, 12, 0),
    panelRadius: clampNum(raw.panelRadius, 0, 20, fallback.panelRadius),
    hudScale: clampNum(raw.hudScale, 0.70, 1.30, fallback.hudScale),
    floatingPauseOpacity: clampNum(raw.floatingPauseOpacity, 0.25, 1.0, fallback.floatingPauseOpacity),
    neonPerformanceMode: 'turbo_gpu',
    showTopStats: typeof raw.showTopStats === 'boolean' ? raw.showTopStats : fallback.showTopStats,
    windowDraggable: typeof raw.windowDraggable === 'boolean' ? raw.windowDraggable : (fallback.windowDraggable ?? true),
    windowPosX: typeof raw.windowPosX === 'number' && Number.isFinite(raw.windowPosX) ? (raw.windowPosX < 0 ? -1 : clampNum(raw.windowPosX, 0, 4000, -1)) : (fallback.windowPosX ?? -1),
    windowPosY: typeof raw.windowPosY === 'number' && Number.isFinite(raw.windowPosY) ? (raw.windowPosY < 0 ? -1 : clampNum(raw.windowPosY, 0, 4000, -1)) : (fallback.windowPosY ?? -1),
    windowScale: clampNum(raw.windowScale, 0.50, 1.10, fallback.windowScale ?? 0.78),
    windowWidthPx: Math.round(clampNum(raw.windowWidthPx, 250, 400, fallback.windowWidthPx ?? 328)),
    windowMaxHeightPct: Math.round(clampNum(raw.windowMaxHeightPct, 28, 90, fallback.windowMaxHeightPct ?? 78)),
    windowSnapMode,
    windowEdgeSnap: typeof raw.windowEdgeSnap === 'boolean' ? raw.windowEdgeSnap : (fallback.windowEdgeSnap ?? true),
    windowEdgeSnapMargin: Math.round(clampNum(raw.windowEdgeSnapMargin, 4, 32, fallback.windowEdgeSnapMargin ?? 14)),
    windowDragOpacity: clampNum(raw.windowDragOpacity, 0.35, 1.0, fallback.windowDragOpacity ?? 0.82),
    windowDragHeaderOnly: typeof raw.windowDragHeaderOnly === 'boolean' ? raw.windowDragHeaderOnly : (fallback.windowDragHeaderOnly ?? true),
    windowCompactMode: typeof raw.windowCompactMode === 'boolean' ? raw.windowCompactMode : (fallback.windowCompactMode ?? false),
    quickHudVisible: typeof raw.quickHudVisible === 'boolean' ? raw.quickHudVisible : (fallback.quickHudVisible ?? true),
    quickFullscreenBtn: typeof raw.quickFullscreenBtn === 'boolean' ? raw.quickFullscreenBtn : (fallback.quickFullscreenBtn ?? true),
    quickScreenshotBtn: typeof raw.quickScreenshotBtn === 'boolean' ? raw.quickScreenshotBtn : (fallback.quickScreenshotBtn ?? true),
    quickCameraModeBtn: typeof raw.quickCameraModeBtn === 'boolean' ? raw.quickCameraModeBtn : (fallback.quickCameraModeBtn ?? true),
    quickResetCamBtn: typeof raw.quickResetCamBtn === 'boolean' ? raw.quickResetCamBtn : (fallback.quickResetCamBtn ?? true),
    quickFullscreenHideUi: typeof raw.quickFullscreenHideUi === 'boolean' ? raw.quickFullscreenHideUi : (fallback.quickFullscreenHideUi ?? false),
    quickFullscreenAutoZen: typeof raw.quickFullscreenAutoZen === 'boolean' ? raw.quickFullscreenAutoZen : (fallback.quickFullscreenAutoZen ?? true),
    quickHudSide: raw.quickHudSide === 'right' ? 'right' : 'left',
    quickHudIconScale: clampNum(raw.quickHudIconScale, 0.75, 1.45, fallback.quickHudIconScale ?? 1.0),
    quickHudButtonGap: Math.round(clampNum(raw.quickHudButtonGap, 4, 20, fallback.quickHudButtonGap ?? 8)),
    quickHudBottomOffset: Math.round(clampNum(raw.quickHudBottomOffset, 0, 120, fallback.quickHudBottomOffset ?? 0)),
    quickHudOpacity: clampNum(raw.quickHudOpacity, 0.35, 1.0, fallback.quickHudOpacity ?? 0.96),
    hudIconUniformColor: true,
    hudIconColor: isLegacyMultiTheme ? '#ffffff' : sanitizeHex(raw.hudIconColor, '#ffffff'),
    hudIconCoreColor: '#ffffff',
    hudIconBadgeColor: '#ff1744',
    hudIconStrokeWidth: clampNum(raw.hudIconStrokeWidth, 0.8, 2.4, fallback.hudIconStrokeWidth ?? 1.65),
    hudIconGlowIntensity: clampNum(raw.hudIconGlowIntensity, 0, 2.5, fallback.hudIconGlowIntensity ?? 1.2),
    hudIconAnimEnabled: typeof raw.hudIconAnimEnabled === 'boolean' ? raw.hudIconAnimEnabled : true,
    hudIconAnimStyle,
    hudIconAnimSpeed: clampNum(raw.hudIconAnimSpeed, 0.3, 3.0, fallback.hudIconAnimSpeed ?? 1.0),
    hudIconBgPlateOpacity: clampNum(raw.hudIconBgPlateOpacity, 0.0, 0.92, fallback.hudIconBgPlateOpacity ?? 0.82),
  };
}

const appliedRootVars = new Map<string, string>();
let lastPulseAttr = '';
let lastStyleAttr = '';
let lastPerfAttr = '';
let lastDualAttr = '';
let lastCornerAttr = '';
let lastHudIconAnimAttr = '';
let lastHudIconStyleAttr = '';
let lastHudIconUniformAttr = '';

function setRootVar(root: HTMLElement, name: string, value: string): void {
  if (appliedRootVars.get(name) === value) return;
  appliedRootVars.set(name, value);
  root.style.setProperty(name, value);
}

export function setUiSliderDragging(_dragging: boolean): void {}

export function applyUiHudCssVars(s: UiHudSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  const [ar, ag, ab] = parseHexToRgb(s.accentColor || '#ff1744', [255, 23, 68]);
  const [sr, sg, sb] = parseHexToRgb(s.secondaryColor || '#ff0033', [255, 0, 51]);
  const [gr, gg, gb] = parseHexToRgb(s.neonGlowColor || '#ff1744', [255, 23, 68]);
  const [pr, pg, pb] = parseHexToRgb(s.panelBgColor || '#050507', [5, 5, 7]);

  const iconHex = s.hudIconColor || '#ffffff';
  const [ir, ig, ib] = parseHexToRgb(iconHex, [255, 255, 255]);
  const iconAnimDur = (2.4 / Math.max(0.3, s.hudIconAnimSpeed ?? 1.0)).toFixed(2);
  const iconPlateOp = Math.max(0, Math.min(0.92, s.hudIconBgPlateOpacity ?? 0.82));

  const hudAlpha = Math.max(s.panelBgOpacity, 0.86);
  const pulseDuration = (2.8 / Math.max(0.2, s.neonPulseSpeed)).toFixed(2);
  const blurPx = s.panelBlur > 0 ? Math.min(12, Math.round(s.panelBlur)) : 0;

  setRootVar(root, '--ui-text-color', s.textColor || '#ffffff');
  setRootVar(root, '--ui-accent-color', s.accentColor || '#ff1744');
  setRootVar(root, '--ui-accent-rgb', `${ar}, ${ag}, ${ab}`);
  setRootVar(root, '--ui-secondary-color', s.secondaryColor || '#ff0033');
  setRootVar(root, '--ui-secondary-rgb', `${sr}, ${sg}, ${sb}`);
  setRootVar(root, '--ui-glow-color', s.neonGlowColor || '#ff1744');
  setRootVar(root, '--ui-glow-rgb', `${gr}, ${gg}, ${gb}`);

  setRootVar(root, '--ui-text-glow', String(s.textGlow));
  setRootVar(root, '--ui-text-shadow', String(s.textShadowDepth));
  setRootVar(root, '--ui-neon-strong', String(s.neonStrength));
  setRootVar(root, '--ui-neon-spread', `${s.neonLineSpread ?? 14}px`);
  setRootVar(root, '--ui-neon-border-width', `${s.neonBorderWidth ?? 1.25}px`);
  setRootVar(root, '--ui-border-opacity', String(s.borderOpacity));

  setRootVar(root, '--ui-pulse-duration', `${pulseDuration}s`);
  setRootVar(root, '--ui-pulse-depth', String(s.neonPulseDepth ?? 0.72));
  setRootVar(root, '--ui-laser-height', `${s.neonLaserBarHeight ?? 1.5}px`);
  setRootVar(root, '--ui-corner-size', `${s.neonCornerGlow ?? 12}px`);
  setRootVar(root, '--ui-orbit-intensity', String(s.neonOrbitIntensity ?? 1.5));

  setRootVar(root, '--ui-panel-bg', `rgba(${pr}, ${pg}, ${pb}, ${s.panelBgOpacity})`);
  setRootVar(root, '--ui-panel-rgb', `${pr}, ${pg}, ${pb}`);
  setRootVar(root, '--ui-panel-blur', blurPx > 0 ? `blur(${blurPx}px)` : 'none');
  setRootVar(root, '--ui-hud-bg', `rgba(${pr}, ${pg}, ${pb}, ${hudAlpha})`);
  setRootVar(root, '--ui-panel-radius', `${s.panelRadius}px`);
  setRootVar(root, '--ui-hud-scale', String(s.hudScale));

  setRootVar(root, '--hud-icon-base-hex', iconHex);
  setRootVar(root, '--hud-icon-base-rgb', `${ir}, ${ig}, ${ib}`);
  setRootVar(root, '--hud-icon-core', '#ffffff');
  setRootVar(root, '--hud-icon-badge', '#ff1744');
  setRootVar(root, '--hud-icon-glow', String(s.hudIconGlowIntensity ?? 1.2));
  setRootVar(root, '--hud-icon-anim-duration', `${iconAnimDur}s`);
  setRootVar(
    root,
    '--hud-icon-plate-bg',
    iconPlateOp > 0.01 ? `rgba(${pr}, ${pg}, ${pb}, ${iconPlateOp.toFixed(2)})` : 'transparent'
  );

  const nextPulse = s.neonPulseEnabled ? 'on' : 'off';
  if (lastPulseAttr !== nextPulse) {
    lastPulseAttr = nextPulse;
    root.setAttribute('data-neon-pulse', nextPulse);
  }

  const nextStyle = s.neonAnimStyle || 'breathe_pulse';
  if (lastStyleAttr !== nextStyle) {
    lastStyleAttr = nextStyle;
    root.setAttribute('data-neon-anim-style', nextStyle);
  }

  const nextPerf = 'turbo_gpu';
  if (lastPerfAttr !== nextPerf) {
    lastPerfAttr = nextPerf;
    root.setAttribute('data-neon-perf-mode', nextPerf);
  }

  const nextDual = 'off';
  if (lastDualAttr !== nextDual) {
    lastDualAttr = nextDual;
    root.setAttribute('data-neon-dual-color', nextDual);
  }

  const nextCorner = s.neonLineCornerAccent ? 'on' : 'off';
  if (lastCornerAttr !== nextCorner) {
    lastCornerAttr = nextCorner;
    root.setAttribute('data-neon-corner', nextCorner);
  }

  const nextIconAnim = s.hudIconAnimEnabled !== false ? 'on' : 'off';
  if (lastHudIconAnimAttr !== nextIconAnim) {
    lastHudIconAnimAttr = nextIconAnim;
    root.setAttribute('data-hud-icon-anim', nextIconAnim);
  }

  const nextIconStyle = s.hudIconAnimStyle || 'breathe';
  if (lastHudIconStyleAttr !== nextIconStyle) {
    lastHudIconStyleAttr = nextIconStyle;
    root.setAttribute('data-hud-icon-style', nextIconStyle);
  }

  const nextIconUniform = 'on';
  if (lastHudIconUniformAttr !== nextIconUniform) {
    lastHudIconUniformAttr = nextIconUniform;
    root.setAttribute('data-hud-icon-uniform', nextIconUniform);
  }
}

export function syncUiThemeEffects(s: UiHudSettings): void {
  applyUiHudCssVars(s);
}
