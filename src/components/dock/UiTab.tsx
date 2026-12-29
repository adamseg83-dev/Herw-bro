import React, { useCallback, useRef, useState } from 'react';
import {
  Activity,
  Eye,
  Flame,
  LayoutTemplate,
  Lock,
  Move,
  Palette,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Unlock,
  Zap,
} from 'lucide-react';
import {
  FreeViewPlayerConfig,
  HudIconAnimStyle,
  NeonAnimStyle,
  UiHudSettings,
  WindowSnapMode,
} from '../../types';
import {
  DEFAULT_FREE_VIEW_PLAYER_CONFIG,
  DEFAULT_UI_HUD_SETTINGS,
  UI_ACCENT_SWATCHES,
  UI_PANEL_BG_SWATCHES,
  UI_TEXT_COLOR_SWATCHES,
} from '../../mmd/UiTheme';
import { NeonOutlineOrbit } from '../NeonOutlineOrbit';
import { SliderRow } from './SliderRow';

export interface UiTabProps {
  uiSettings: UiHudSettings;
  freeViewPlayer: FreeViewPlayerConfig;
  showFreeViewHud: boolean;
  showFloatingFps: boolean;
  locked: boolean;
  onToggleLock: () => void;
  onUiSettingsChange: (next: UiHudSettings) => void;
  onResetUiSettings: () => void;
  onFreeViewPlayerChange: (next: FreeViewPlayerConfig) => void;
  onResetFreeViewPlayer: () => void;
  onToggleFreeViewHud: () => void;
  onToggleFloatingFps: () => void;
  onResetFloatingFpsPos: () => void;
}

type UiSubSection = 'theme' | 'neon' | 'hud' | 'player' | 'window';

const NEON_ANIM_MODES: readonly {
  id: NeonAnimStyle;
  label: string;
  desc: string;
}[] = [
  { id: 'breathe_pulse', label: 'Emanate Pulse', desc: 'Radiating red neon waves' },
  { id: 'laser_orbit', label: 'Laser Orbit', desc: 'Red/white perimeter beam' },
  { id: 'electric_sweep', label: 'Electric Sweep', desc: 'Fast crimson light sweep' },
  { id: 'cyber_strobe', label: 'Overdrive Pulse', desc: 'Rhythmic red neon surge' },
  { id: 'solid_radiant', label: 'Solid Red', desc: 'Steady laser red outline' },
];

const HUD_ICON_ANIM_MODES: readonly { id: HudIconAnimStyle; label: string }[] = [
  { id: 'breathe', label: 'Breathe' },
  { id: 'wave_flow', label: 'Wave' },
  { id: 'cyber_pulse', label: 'Pulse' },
  { id: 'solid', label: 'Solid' },
];

const WINDOW_SNAP_PRESETS: readonly { id: WindowSnapMode; label: string; dotClass: string }[] = [
  { id: 'top_left', label: 'Top L', dotClass: 'top-1 left-1' },
  { id: 'top_right', label: 'Top R', dotClass: 'top-1 right-1' },
  { id: 'bottom_left', label: 'Bot L', dotClass: 'bottom-1 left-1' },
  { id: 'bottom_right', label: 'Bot R', dotClass: 'bottom-1 right-1' },
  { id: 'bottom_sheet', label: 'Bottom', dotClass: 'bottom-1 left-1/2 -translate-x-1/2 w-3' },
  { id: 'free', label: 'Free', dotClass: 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2' },
];

const PLAYER_BAR_SWATCHES: readonly { label: string; hex: string }[] = [
  { label: 'Laser Red', hex: '#ff1744' },
  { label: 'Crimson', hex: '#ff0033' },
  { label: 'Scarlet', hex: '#ff3d5a' },
  { label: 'Pure White', hex: '#ffffff' },
  { label: 'Silver', hex: '#e4e4e7' },
  { label: 'Dark Crimson', hex: '#26080f' },
  { label: 'Matte Black', hex: '#050507' },
];

/* -------- Luminous Studio Primitives -------- */

const SectionLabel: React.FC<{ title: string; meta?: string; right?: React.ReactNode }> = ({
  title,
  meta,
  right,
}) => (
  <div className="flex items-center justify-between gap-2 px-0.5">
    <div className="flex items-center gap-1.5 min-w-0">
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{
          backgroundColor: 'var(--ui-accent-color)',
          boxShadow: '0 0 8px var(--ui-accent-color)',
        }}
      />
      <span className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-zinc-200 truncate">
        {title}
      </span>
      {meta && <span className="text-[9px] font-mono-tabular neon-cyan">{meta}</span>}
    </div>
    {right}
  </div>
);

const StudioSwitch: React.FC<{
  checked: boolean;
  label: string;
  sublabel?: string;
  onChange: () => void;
}> = ({ checked, label, sublabel, onChange }) => (
  <button
    type="button"
    onClick={onChange}
    role="switch"
    aria-checked={checked}
    className="w-full flex items-center justify-between gap-3 py-2 px-2.5 rounded-lg border transition-all text-left"
    style={
      checked
        ? {
            background:
              'linear-gradient(135deg, rgba(var(--ui-accent-rgb), 0.14) 0%, rgba(var(--ui-secondary-rgb), 0.08) 100%)',
            borderColor: 'rgba(var(--ui-accent-rgb), 0.48)',
            boxShadow: '0 0 12px rgba(var(--ui-glow-rgb), 0.14)',
          }
        : {
            backgroundColor: 'rgba(255, 255, 255, 0.025)',
            borderColor: 'rgba(255, 255, 255, 0.08)',
          }
    }
  >
    <div className="min-w-0 flex-1">
      <div className="text-[11px] font-medium text-white truncate">{label}</div>
      {sublabel && <div className="text-[9.5px] text-zinc-400 leading-snug mt-0.5">{sublabel}</div>}
    </div>
    <span
      className="relative inline-flex h-[18px] w-[34px] shrink-0 items-center rounded-full border transition-all"
      style={
        checked
          ? {
              background:
                'linear-gradient(90deg, rgba(var(--ui-accent-rgb), 0.72), rgba(var(--ui-secondary-rgb), 0.72))',
              borderColor: 'rgba(255,255,255,0.65)',
              boxShadow: '0 0 10px rgba(var(--ui-accent-rgb), 0.5)',
            }
          : {
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderColor: 'rgba(255, 255, 255, 0.14)',
            }
      }
    >
      <span
        className={`inline-block h-[12px] w-[12px] rounded-full transition-transform ${
          checked ? 'translate-x-[18px] bg-white shadow-[0_0_6px_#fff]' : 'translate-x-[2px] bg-zinc-400'
        }`}
      />
    </span>
  </button>
);

const ToggleChip: React.FC<{
  active: boolean;
  label: string;
  stateText?: string;
  fullWidth?: boolean;
  onClick: () => void;
}> = ({ active, label, stateText, fullWidth, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`min-h-[30px] px-2.5 rounded-lg text-[10px] font-medium flex items-center justify-between gap-2 border transition-all ${
      fullWidth ? 'col-span-2' : ''
    } ${active ? 'neon-btn-active' : 'bg-white/[0.025] border-white/[0.08] text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'}`}
  >
    <span className="truncate">{label}</span>
    {stateText !== undefined && (
      <span
        className="text-[8.5px] font-mono-tabular font-bold shrink-0"
        style={{ color: active ? 'var(--ui-accent-color)' : '#71717a' }}
      >
        {stateText}
      </span>
    )}
  </button>
);

const ColorRow: React.FC<{
  label: string;
  hint?: string;
  value: string;
  swatches?: readonly { label: string; hex: string }[];
  onChange: (hex: string) => void;
}> = ({ label, hint, value, swatches, onChange }) => (
  <div className="space-y-1.5 pt-2.5 first:pt-0 border-t border-white/[0.07] first:border-t-0">
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <span className="text-[10.5px] font-medium text-zinc-100">{label}</span>
        {hint && <span className="ml-1.5 text-[9px] text-zinc-400">{hint}</span>}
      </div>
      <label className="inline-flex items-center gap-1.5 cursor-pointer bg-black/50 hover:bg-black/70 border border-white/[0.16] px-2 py-0.5 rounded-md transition-colors shrink-0">
        <span
          className="w-3 h-3 rounded-full border border-white/50 shrink-0"
          style={{ backgroundColor: value, boxShadow: `0 0 8px ${value}` }}
        />
        <span className="font-mono-tabular text-[9px] uppercase text-zinc-200">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`Pick ${label}`}
          className="sr-only"
        />
      </label>
    </div>

    {swatches && swatches.length > 0 && (
      <div className="flex items-center gap-1.5 overflow-x-auto studio-hscroll pb-0.5">
        {swatches.map((sw) => {
          const active = value.toLowerCase() === sw.hex.toLowerCase();
          return (
            <button
              key={`${label}-${sw.hex}`}
              type="button"
              onClick={() => onChange(sw.hex)}
              title={sw.label}
              className={`shrink-0 h-6 px-2 rounded-md inline-flex items-center gap-1.5 text-[9.5px] font-medium border transition-all ${
                active
                  ? 'bg-white/[0.14] text-white'
                  : 'bg-white/[0.03] border-white/[0.07] text-zinc-300 hover:text-white hover:bg-white/[0.08]'
              }`}
              style={
                active
                  ? {
                      borderColor: sw.hex,
                      boxShadow: `0 0 10px ${sw.hex}66`,
                    }
                  : undefined
              }
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/35 shrink-0"
                style={{
                  backgroundColor: sw.hex,
                  boxShadow: active ? `0 0 7px ${sw.hex}` : `0 0 4px ${sw.hex}88`,
                }}
              />
              <span>{sw.label}</span>
            </button>
          );
        })}
      </div>
    )}
  </div>
);

/**
 * Live Neon Theme Preview Banner — immediately visualizes the active animated glow,
 * corner brackets, dual-color laser bar, and typography emission.
 */
const LiveNeonPreview: React.FC<{ uiSettings: UiHudSettings }> = ({ uiSettings }) => {
  const animLabel =
    NEON_ANIM_MODES.find((m) => m.id === uiSettings.neonAnimStyle)?.label ?? 'Emanate Pulse';

  return (
    <div
      className="relative overflow-visible px-3 py-2.5 ui-panel-surface"
      style={{ borderRadius: `${Math.min(16, uiSettings.panelRadius)}px` }}
    >
      <NeonOutlineOrbit />
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 neon-cyan shrink-0" />
            <span className="text-[11px] font-bold tracking-wide font-display text-white truncate">
              Obsidian Red Neon
            </span>
          </div>
          <div className="text-[9px] text-zinc-300/90 mt-0.5 truncate">
            {uiSettings.neonPulseEnabled ? `${animLabel} · Emanating` : 'Static Red Line'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span
            className="w-4 h-4 rounded-full border border-white/60"
            style={{
              backgroundColor: uiSettings.accentColor,
              boxShadow: `0 0 10px ${uiSettings.accentColor}`,
            }}
            title="Primary Neon"
          />
          <span
            className="w-4 h-4 rounded-full border border-white/60"
            style={{
              backgroundColor: uiSettings.secondaryColor,
              boxShadow: `0 0 10px ${uiSettings.secondaryColor}`,
            }}
            title="Secondary Plasma"
          />
        </div>
      </div>
      <div className="neon-laser-bar mt-2 relative z-10" aria-hidden="true" />
    </div>
  );
};

export const UiTab: React.FC<UiTabProps> = React.memo((props) => {
  const {
    uiSettings,
    freeViewPlayer,
    showFreeViewHud,
    showFloatingFps,
    locked,
    onToggleLock,
    onUiSettingsChange,
    onResetUiSettings,
    onFreeViewPlayerChange,
    onResetFreeViewPlayer,
    onToggleFreeViewHud,
    onToggleFloatingFps,
    onResetFloatingFpsPos,
  } = props;

  const [subSection, setSubSection] = useState<UiSubSection>('theme');

  const settingsRef = useRef(uiSettings);
  settingsRef.current = uiSettings;
  const playerRef = useRef(freeViewPlayer);
  playerRef.current = freeViewPlayer;

  const updateField = useCallback(
    <K extends keyof UiHudSettings>(key: K, val: UiHudSettings[K]) => {
      onUiSettingsChange({ ...settingsRef.current, [key]: val });
    },
    [onUiSettingsChange]
  );

  const updatePlayerField = useCallback(
    <K extends keyof FreeViewPlayerConfig>(key: K, val: FreeViewPlayerConfig[K]) => {
      onFreeViewPlayerChange({ ...playerRef.current, [key]: val });
    },
    [onFreeViewPlayerChange]
  );

  // Surface & Neon callbacks
  const onBgOpacityPct = useCallback(
    (pct: number) => updateField('panelBgOpacity', Number((pct / 100).toFixed(2))),
    [updateField]
  );
  const onPanelBlur = useCallback((v: number) => updateField('panelBlur', v), [updateField]);
  const onPanelRadius = useCallback((v: number) => updateField('panelRadius', v), [updateField]);
  const onBorderOpacity = useCallback((v: number) => updateField('borderOpacity', v), [updateField]);
  const onTextShadow = useCallback((v: number) => updateField('textShadowDepth', v), [updateField]);
  const onTextGlow = useCallback((v: number) => updateField('textGlow', v), [updateField]);
  const onNeonStrength = useCallback((v: number) => updateField('neonStrength', v), [updateField]);
  const onNeonSpread = useCallback((v: number) => updateField('neonLineSpread', v), [updateField]);
  const onNeonBorderWidth = useCallback((v: number) => updateField('neonBorderWidth', v), [updateField]);
  const onNeonPulseSpeed = useCallback((v: number) => updateField('neonPulseSpeed', v), [updateField]);
  const onNeonPulseDepth = useCallback((v: number) => updateField('neonPulseDepth', v), [updateField]);
  const onNeonChromaSpeed = useCallback((v: number) => updateField('neonChromaSpeed', v), [updateField]);
  const onNeonLaserHeight = useCallback((v: number) => updateField('neonLaserBarHeight', v), [updateField]);
  const onNeonOrbitIntensity = useCallback((v: number) => updateField('neonOrbitIntensity', v), [updateField]);
  const onNeonCornerSize = useCallback((v: number) => updateField('neonCornerGlow', v), [updateField]);
  const onHudScale = useCallback((v: number) => updateField('hudScale', v), [updateField]);

  // HUD Icons callbacks
  const onQuickIconScale = useCallback((v: number) => updateField('quickHudIconScale', v), [updateField]);
  const onQuickButtonGap = useCallback((v: number) => updateField('quickHudButtonGap', v), [updateField]);
  const onQuickBottomOffset = useCallback((v: number) => updateField('quickHudBottomOffset', v), [updateField]);
  const onQuickOpacity = useCallback((v: number) => updateField('quickHudOpacity', v), [updateField]);
  const onIconStrokeWidth = useCallback((v: number) => updateField('hudIconStrokeWidth', v), [updateField]);
  const onIconGlowIntensity = useCallback((v: number) => updateField('hudIconGlowIntensity', v), [updateField]);
  const onIconAnimSpeed = useCallback((v: number) => updateField('hudIconAnimSpeed', v), [updateField]);
  const onIconPlateOpacityPct = useCallback(
    (pct: number) => updateField('hudIconBgPlateOpacity', Number((pct / 100).toFixed(2))),
    [updateField]
  );

  const onResetQuickHud = useCallback(
    () =>
      onUiSettingsChange({
        ...settingsRef.current,
        quickHudVisible: DEFAULT_UI_HUD_SETTINGS.quickHudVisible,
        quickFullscreenBtn: DEFAULT_UI_HUD_SETTINGS.quickFullscreenBtn,
        quickScreenshotBtn: DEFAULT_UI_HUD_SETTINGS.quickScreenshotBtn,
        quickCameraModeBtn: DEFAULT_UI_HUD_SETTINGS.quickCameraModeBtn,
        quickResetCamBtn: DEFAULT_UI_HUD_SETTINGS.quickResetCamBtn,
        quickFullscreenHideUi: DEFAULT_UI_HUD_SETTINGS.quickFullscreenHideUi,
        quickFullscreenAutoZen: DEFAULT_UI_HUD_SETTINGS.quickFullscreenAutoZen,
        quickHudSide: DEFAULT_UI_HUD_SETTINGS.quickHudSide,
        quickHudIconScale: DEFAULT_UI_HUD_SETTINGS.quickHudIconScale,
        quickHudButtonGap: DEFAULT_UI_HUD_SETTINGS.quickHudButtonGap,
        quickHudBottomOffset: DEFAULT_UI_HUD_SETTINGS.quickHudBottomOffset,
        quickHudOpacity: DEFAULT_UI_HUD_SETTINGS.quickHudOpacity,
        hudIconUniformColor: DEFAULT_UI_HUD_SETTINGS.hudIconUniformColor,
        hudIconColor: DEFAULT_UI_HUD_SETTINGS.hudIconColor,
        hudIconBadgeColor: DEFAULT_UI_HUD_SETTINGS.hudIconBadgeColor,
        hudIconStrokeWidth: DEFAULT_UI_HUD_SETTINGS.hudIconStrokeWidth,
        hudIconGlowIntensity: DEFAULT_UI_HUD_SETTINGS.hudIconGlowIntensity,
        hudIconAnimEnabled: DEFAULT_UI_HUD_SETTINGS.hudIconAnimEnabled,
        hudIconAnimStyle: DEFAULT_UI_HUD_SETTINGS.hudIconAnimStyle,
        hudIconAnimSpeed: DEFAULT_UI_HUD_SETTINGS.hudIconAnimSpeed,
        hudIconBgPlateOpacity: DEFAULT_UI_HUD_SETTINGS.hudIconBgPlateOpacity,
      }),
    [onUiSettingsChange]
  );

  // Window callbacks
  const onWindowScale = useCallback((v: number) => updateField('windowScale', v), [updateField]);
  const onWindowWidthPx = useCallback((v: number) => updateField('windowWidthPx', v), [updateField]);
  const onWindowMaxHeightPct = useCallback(
    (v: number) => updateField('windowMaxHeightPct', v),
    [updateField]
  );
  const onWindowDragOpacity = useCallback(
    (v: number) => updateField('windowDragOpacity', v),
    [updateField]
  );
  const onWindowEdgeSnapMargin = useCallback(
    (v: number) => updateField('windowEdgeSnapMargin', v),
    [updateField]
  );
  const onWindowPosX = useCallback(
    (v: number) =>
      onUiSettingsChange({
        ...settingsRef.current,
        windowSnapMode: 'free',
        windowPosX: Math.round(v),
      }),
    [onUiSettingsChange]
  );
  const onWindowPosY = useCallback(
    (v: number) =>
      onUiSettingsChange({
        ...settingsRef.current,
        windowSnapMode: 'free',
        windowPosY: Math.round(v),
      }),
    [onUiSettingsChange]
  );
  const onResetWindowPosition = useCallback(
    () =>
      onUiSettingsChange({
        ...settingsRef.current,
        windowSnapMode: 'top_right',
        windowPosX: -1,
        windowPosY: -1,
        windowScale: DEFAULT_UI_HUD_SETTINGS.windowScale,
        windowWidthPx: DEFAULT_UI_HUD_SETTINGS.windowWidthPx,
        windowMaxHeightPct: DEFAULT_UI_HUD_SETTINGS.windowMaxHeightPct,
      }),
    [onUiSettingsChange]
  );

  const subTabs: Array<{ id: UiSubSection; label: string; icon: React.ReactNode }> = [
    { id: 'theme', label: 'Theme', icon: <Palette className="w-3 h-3" /> },
    { id: 'neon', label: 'Neon', icon: <Zap className="w-3 h-3" /> },
    { id: 'hud', label: 'HUD', icon: <Eye className="w-3 h-3" /> },
    { id: 'player', label: 'Player', icon: <Play className="w-3 h-3" /> },
    { id: 'window', label: 'Win', icon: <Move className="w-3 h-3" /> },
  ];

  return (
    <div className="space-y-3 pb-2">
      {/* Header Toolbar */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
        <div className="flex items-center gap-2 min-w-0">
          <SlidersHorizontal className="w-3.5 h-3.5 neon-cyan shrink-0" />
          <span className="text-[11px] font-semibold tracking-wide text-white truncate font-display">
            Neon Theme &amp; HUD
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleLock}
            className={`min-h-[24px] px-2 rounded-md text-[9.5px] font-medium inline-flex items-center gap-1 border transition-colors ${
              locked
                ? 'bg-amber-400/15 text-amber-200 border-amber-400/40'
                : 'bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 border-white/[0.1]'
            }`}
          >
            {locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5 neon-cyan" />}
            <span>{locked ? 'Locked' : 'Unlocked'}</span>
          </button>
          <button
            type="button"
            onClick={onResetUiSettings}
            title="Reset theme, neon glow, overlays, and window settings"
            className="min-h-[24px] px-2 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[9.5px] font-medium text-zinc-200 inline-flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-2.5 h-2.5 neon-pink" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Always-Visible Display ON/OFF Strip */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={onToggleFreeViewHud}
          className={`flex flex-col items-start gap-0.5 px-2.5 py-2 rounded-lg border transition-all text-left ${
            showFreeViewHud ? 'neon-btn-active' : 'bg-white/[0.025] border-white/[0.07] text-zinc-500 hover:text-zinc-200'
          }`}
        >
          <span className="text-[9px] font-medium truncate w-full">Polygons Bar</span>
          <span
            className="text-[8.5px] font-mono-tabular font-bold"
            style={{ color: showFreeViewHud ? 'var(--ui-accent-color)' : '#52525b' }}
          >
            {showFreeViewHud ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleFloatingFps}
          className={`flex flex-col items-start gap-0.5 px-2.5 py-2 rounded-lg border transition-all text-left ${
            showFloatingFps ? 'neon-btn-active' : 'bg-white/[0.025] border-white/[0.07] text-zinc-500 hover:text-zinc-200'
          }`}
        >
          <span className="text-[9px] font-medium truncate w-full">FPS Counter</span>
          <span
            className="text-[8.5px] font-mono-tabular font-bold"
            style={{ color: showFloatingFps ? 'var(--ui-accent-color)' : '#52525b' }}
          >
            {showFloatingFps ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => updatePlayerField('enabled', !freeViewPlayer.enabled)}
          className={`flex flex-col items-start gap-0.5 px-2.5 py-2 rounded-lg border transition-all text-left ${
            freeViewPlayer.enabled ? 'neon-btn-active' : 'bg-white/[0.025] border-white/[0.07] text-zinc-500 hover:text-zinc-200'
          }`}
        >
          <span className="text-[9px] font-medium truncate w-full">Neon Player</span>
          <span
            className="text-[8.5px] font-mono-tabular font-bold"
            style={{ color: freeViewPlayer.enabled ? 'var(--ui-accent-color)' : '#52525b' }}
          >
            {freeViewPlayer.enabled ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* 5-Tab Glowing Navigation */}
      <div className="grid grid-cols-5 gap-0.5 rounded-lg bg-black/45 p-0.5 border border-white/[0.1]">
        {subTabs.map((tab) => {
          const active = subSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubSection(tab.id)}
              className={`min-h-[28px] px-0.5 rounded-md text-[9px] font-semibold inline-flex items-center justify-center gap-0.5 whitespace-nowrap transition-all ${
                active ? 'neon-btn-active' : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Live Preview Banner shown on Theme & Neon tabs */}
      {(subSection === 'theme' || subSection === 'neon') && (
        <LiveNeonPreview uiSettings={uiSettings} />
      )}

      {/* TAB 1: OBSIDIAN BLACK, WHITE & EMANATING RED NEON THEME */}
      {subSection === 'theme' && (
        <div className="space-y-3.5">
          <div className="space-y-2">
            <SectionLabel title="Studio Theme" meta="LOCKED 60 FPS" />
            <div className="rounded-xl border border-red-500/75 bg-[#050507] p-3 relative overflow-hidden">
              <div className="neon-laser-bar mb-2.5" />
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11.5px] font-bold text-white tracking-wide">
                    Obsidian Red Neon
                  </div>
                  <div className="text-[9.5px] text-zinc-400 mt-0.5">
                    Pure Matte Black · Crisp White · Animated Emanating Red Neon Lines
                  </div>
                </div>
                <span className="flex items-center gap-1 shrink-0">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#050507] border border-white/40" />
                  <span className="w-3.5 h-3.5 rounded-full bg-white border border-white/40" />
                  <span className="w-3.5 h-3.5 rounded-full bg-[#ff1744] shadow-[0_0_8px_#ff1744]" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => onUiSettingsChange({ ...DEFAULT_UI_HUD_SETTINGS })}
                className="mt-2.5 w-full min-h-[28px] rounded-lg border border-red-500/60 bg-red-500/12 hover:bg-red-500/20 text-[10px] font-semibold text-white transition-colors"
              >
                Reset to Default Obsidian Red
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.08] space-y-2">
            <SectionLabel title="Red / White / Black Tuning" />
            <div className="space-y-0">
              <ColorRow
                label="Red Neon Line"
                value={uiSettings.accentColor}
                swatches={UI_ACCENT_SWATCHES}
                onChange={(hex) => updateField('accentColor', hex)}
              />
              <ColorRow
                label="Panel Black Shade"
                value={uiSettings.panelBgColor}
                swatches={UI_PANEL_BG_SWATCHES}
                onChange={(hex) => updateField('panelBgColor', hex)}
              />
              <ColorRow
                label="Text White Shade"
                value={uiSettings.textColor}
                swatches={UI_TEXT_COLOR_SWATCHES}
                onChange={(hex) => updateField('textColor', hex)}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ANIMATED GLOWING NEON LIGHTS & GLASS FINISH */}
      {subSection === 'neon' && (
        <div className="space-y-3.5">
          <div className="space-y-2">
            <SectionLabel title="Animated Neon Lights" />
            <StudioSwitch
              checked={uiSettings.neonPulseEnabled}
              label="Animate Glowing Neon Lines"
              sublabel="Turns on moving laser borders, light sweeps, and living glow across the studio UI."
              onChange={() => updateField('neonPulseEnabled', !uiSettings.neonPulseEnabled)}
            />

            <div className="grid grid-cols-2 gap-1.5">
              {NEON_ANIM_MODES.map((mode) => {
                const active = uiSettings.neonAnimStyle === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      onUiSettingsChange({
                        ...settingsRef.current,
                        neonAnimStyle: mode.id,
                        neonPulseEnabled: true,
                      })
                    }
                    className={`p-2 rounded-lg border text-left transition-all ${
                      active
                        ? 'neon-btn-active'
                        : 'bg-white/[0.025] border-white/[0.08] text-zinc-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="text-[10px] font-semibold flex items-center gap-1 text-white">
                      <Flame className={`w-2.5 h-2.5 ${active ? 'neon-cyan' : 'text-zinc-500'}`} />
                      <span className="truncate">{mode.label}</span>
                    </div>
                    <div className="text-[8.5px] text-zinc-400 truncate mt-0.5">{mode.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <ToggleChip
                active={uiSettings.neonDualColorMix}
                label="Dual-Color Flow"
                stateText={uiSettings.neonDualColorMix ? '2-TONE' : '1-TONE'}
                onClick={() => updateField('neonDualColorMix', !uiSettings.neonDualColorMix)}
              />
              <ToggleChip
                active={uiSettings.neonLineCornerAccent}
                label="Corner Brackets"
                stateText={uiSettings.neonLineCornerAccent ? 'ON' : 'OFF'}
                onClick={() => updateField('neonLineCornerAccent', !uiSettings.neonLineCornerAccent)}
              />
              <ToggleChip
                fullWidth
                active={uiSettings.neonPerformanceMode === 'ultra_fx'}
                label="Outer Glow Render Profile"
                stateText={uiSettings.neonPerformanceMode === 'ultra_fx' ? 'ULTRA BLOOM' : 'TURBO GPU'}
                onClick={() =>
                  updateField(
                    'neonPerformanceMode',
                    uiSettings.neonPerformanceMode === 'ultra_fx' ? 'turbo_gpu' : 'ultra_fx'
                  )
                }
              />
            </div>
          </div>

          <div
            className={`pt-3 border-t border-white/[0.08] space-y-2 ${
              locked ? 'pointer-events-none opacity-65' : ''
            }`}
          >
            <SectionLabel title="Glow &amp; Animation Sliders" />
            <SliderRow
              label="Neon Glow Strength"
              description="Overall brightness of the glowing light halo around panels and dividers."
              value={uiSettings.neonStrength}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonStrength}
              min={0}
              max={3.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={onNeonStrength}
            />
            <SliderRow
              label="Bloom Spread Radius"
              description="How far the colored neon light radiates outward from panel edges."
              value={uiSettings.neonLineSpread}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonLineSpread}
              min={2}
              max={36}
              step={1}
              unit="px"
              locked={locked}
              onChange={onNeonSpread}
            />
            <SliderRow
              label="Animation Speed"
              description="How fast the orbiting laser, light sweep, and breathing glow move."
              value={uiSettings.neonPulseSpeed}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonPulseSpeed}
              min={0.2}
              max={3.5}
              step={0.05}
              unit="x"
              rose
              locked={locked}
              onChange={onNeonPulseSpeed}
            />
            <SliderRow
              label="Orbit Tracer Brightness"
              description="Intensity of the rotating dual-color laser beam along panel borders."
              value={uiSettings.neonOrbitIntensity}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonOrbitIntensity}
              min={0}
              max={2.5}
              step={0.05}
              unit="x"
              rose
              locked={locked}
              onChange={onNeonOrbitIntensity}
            />
            <SliderRow
              label="Pulse Depth"
              description="How strongly the glow fades and flares during Breathe Pulse mode."
              value={uiSettings.neonPulseDepth}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonPulseDepth}
              min={0.1}
              max={1.0}
              step={0.05}
              locked={locked}
              onChange={onNeonPulseDepth}
            />
            <SliderRow
              label="Chroma Spectrum Speed"
              description="How fast colors shift through the rainbow in Chroma Prism mode."
              value={uiSettings.neonChromaSpeed}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonChromaSpeed}
              min={0.2}
              max={3.0}
              step={0.05}
              unit="x"
              rose
              locked={locked}
              onChange={onNeonChromaSpeed}
            />
            <SliderRow
              label="Neon Border Thickness"
              description="Width of the glowing perimeter outline around studio windows."
              value={uiSettings.neonBorderWidth}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonBorderWidth}
              min={0.5}
              max={4.5}
              step={0.1}
              unit="px"
              locked={locked}
              onChange={onNeonBorderWidth}
            />
            <SliderRow
              label="Border Tube Opacity"
              description="How solid and vivid the neon rim line looks."
              value={uiSettings.borderOpacity}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.borderOpacity}
              min={0.1}
              max={1.0}
              step={0.05}
              locked={locked}
              onChange={onBorderOpacity}
            />
            <SliderRow
              label="Laser Divider Height"
              description="Thickness of the animated flowing laser bars under headers."
              value={uiSettings.neonLaserBarHeight}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonLaserBarHeight}
              min={1.0}
              max={6.0}
              step={0.5}
              unit="px"
              locked={locked}
              onChange={onNeonLaserHeight}
            />
            <SliderRow
              label="Corner Bracket Size"
              description="Length of the glowing architectural L-brackets at panel corners."
              value={uiSettings.neonCornerGlow}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonCornerGlow}
              min={0}
              max={24}
              step={1}
              unit="px"
              locked={locked}
              onChange={onNeonCornerSize}
            />
            <SliderRow
              label="Text Neon Glow"
              description="Adds crisp luminous glow behind accent labels and readouts."
              value={uiSettings.textGlow}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.textGlow}
              min={0}
              max={2.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={onTextGlow}
            />
            <SliderRow
              label="Text Depth Shadow"
              description="Dark drop shadow behind text so labels stay sharp on bright stages."
              value={uiSettings.textShadowDepth}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.textShadowDepth}
              min={0}
              max={2.0}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={onTextShadow}
            />
          </div>

          <div
            className={`pt-3 border-t border-white/[0.08] space-y-2 ${
              locked ? 'pointer-events-none opacity-65' : ''
            }`}
          >
            <SectionLabel title="Glass Surface" />
            <SliderRow
              label="Glass Opacity"
              description="How dark or see-through the tinted glass backing is."
              value={Math.round(uiSettings.panelBgOpacity * 100)}
              defaultValue={Math.round(DEFAULT_UI_HUD_SETTINGS.panelBgOpacity * 100)}
              min={0}
              max={95}
              step={2}
              unit="%"
              locked={locked}
              onChange={onBgOpacityPct}
            />
            <SliderRow
              label="Backdrop Frost Blur"
              description="How smoothly the 3D scene blurs behind studio panels."
              value={uiSettings.panelBlur}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.panelBlur}
              min={0}
              max={28}
              step={1}
              unit="px"
              locked={locked}
              onChange={onPanelBlur}
            />
            <SliderRow
              label="Corner Radius"
              description="Makes panel corners sharp futuristic or softly rounded."
              value={uiSettings.panelRadius}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.panelRadius}
              min={0}
              max={24}
              step={1}
              unit="px"
              locked={locked}
              onChange={onPanelRadius}
            />
          </div>
        </div>
      )}

      {/* TAB 3: HUD READOUTS & ANIMATED NEON VIEWPORT ICONS */}
      {subSection === 'hud' && (
        <div className="space-y-3.5">
          <div className="space-y-2">
            <SectionLabel title="HUD Readouts" />
            <StudioSwitch
              checked={showFreeViewHud}
              label="Free View Polygons Bar"
              sublabel="Shows live Tris, Drawn, Bones/Physics, and Draw Calls with live neon edge."
              onChange={onToggleFreeViewHud}
            />
            <StudioSwitch
              checked={showFloatingFps}
              label="Floating FPS Counter"
              sublabel="Displays a compact glowing frame-rate readout over the viewport."
              onChange={onToggleFloatingFps}
            />
            <div className="flex items-center justify-between gap-2 px-0.5 pt-0.5">
              <span className="text-[9.5px] text-zinc-400 flex items-center gap-1">
                <Activity className="w-3 h-3 neon-cyan" />
                Polygons Bar shows in Free 360° camera.
              </span>
              <button
                type="button"
                onClick={onResetFloatingFpsPos}
                className="min-h-[24px] px-2 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[9px] font-medium text-zinc-200 inline-flex items-center gap-1 shrink-0 transition-colors"
              >
                <RotateCcw className="w-2.5 h-2.5 neon-cyan" />
                <span>Reset FPS Pos</span>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
            <SectionLabel
              title="Animated Viewport Icons"
              right={
                <button
                  type="button"
                  onClick={onResetQuickHud}
                  className="min-h-[22px] px-2 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[9px] font-medium text-zinc-200 inline-flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-2.5 h-2.5 neon-pink" />
                  <span>Reset</span>
                </button>
              }
            />

            <StudioSwitch
              checked={uiSettings.hudIconAnimEnabled !== false}
              label="Animate Glowing HUD Icons"
              sublabel="Adds breathing, wave flow, or energy pulse glow to floating action buttons."
              onChange={() => updateField('hudIconAnimEnabled', !(uiSettings.hudIconAnimEnabled !== false))}
            />

            <div className="grid grid-cols-4 gap-1">
              {HUD_ICON_ANIM_MODES.map((m) => {
                const active = (uiSettings.hudIconAnimStyle ?? 'breathe') === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      onUiSettingsChange({
                        ...settingsRef.current,
                        hudIconAnimStyle: m.id,
                        hudIconAnimEnabled: true,
                      })
                    }
                    className={`min-h-[28px] px-1 rounded-md border text-[9.5px] font-semibold transition-all ${
                      active
                        ? 'neon-btn-active'
                        : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <ToggleChip
                active={uiSettings.quickHudVisible !== false}
                label="Quick Action Bar"
                stateText={uiSettings.quickHudVisible !== false ? 'ON' : 'OFF'}
                onClick={() => updateField('quickHudVisible', !(uiSettings.quickHudVisible !== false))}
              />
              <button
                type="button"
                onClick={() =>
                  updateField('quickHudSide', uiSettings.quickHudSide === 'right' ? 'left' : 'right')
                }
                className="min-h-[30px] px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-[10px] font-medium text-zinc-100 flex items-center justify-between transition-colors"
              >
                <span>Edge Side</span>
                <span className="text-[8.5px] font-mono-tabular uppercase font-bold neon-cyan">
                  {uiSettings.quickHudSide === 'right' ? 'Right' : 'Left'}
                </span>
              </button>
              <ToggleChip
                active={uiSettings.quickFullscreenBtn !== false}
                label="Fullscreen Icon"
                stateText={uiSettings.quickFullscreenBtn !== false ? 'ON' : 'OFF'}
                onClick={() =>
                  updateField('quickFullscreenBtn', !(uiSettings.quickFullscreenBtn !== false))
                }
              />
              <ToggleChip
                active={uiSettings.quickScreenshotBtn !== false}
                label="Screenshot Icon"
                stateText={uiSettings.quickScreenshotBtn !== false ? 'ON' : 'OFF'}
                onClick={() =>
                  updateField('quickScreenshotBtn', !(uiSettings.quickScreenshotBtn !== false))
                }
              />
              <ToggleChip
                active={uiSettings.quickCameraModeBtn !== false}
                label="Camera Mode"
                stateText={uiSettings.quickCameraModeBtn !== false ? 'ON' : 'OFF'}
                onClick={() =>
                  updateField('quickCameraModeBtn', !(uiSettings.quickCameraModeBtn !== false))
                }
              />
              <ToggleChip
                active={uiSettings.quickResetCamBtn !== false}
                label="Reset Camera"
                stateText={uiSettings.quickResetCamBtn !== false ? 'ON' : 'OFF'}
                onClick={() =>
                  updateField('quickResetCamBtn', !(uiSettings.quickResetCamBtn !== false))
                }
              />
              <ToggleChip
                active={Boolean(uiSettings.quickFullscreenHideUi)}
                label="FS Auto-Hide UI"
                stateText={uiSettings.quickFullscreenHideUi ? 'ON' : 'OFF'}
                onClick={() =>
                  updateField('quickFullscreenHideUi', !uiSettings.quickFullscreenHideUi)
                }
              />
              <ToggleChip
                fullWidth
                active={uiSettings.quickFullscreenAutoZen !== false}
                label="Fullscreen Zen Mode Fallback"
                stateText={uiSettings.quickFullscreenAutoZen !== false ? 'ON' : 'OFF'}
                onClick={() =>
                  updateField('quickFullscreenAutoZen', !(uiSettings.quickFullscreenAutoZen !== false))
                }
              />
            </div>

            <div className="space-y-0 pt-1">
              <ColorRow
                label="Icon Neon Color"
                value={uiSettings.hudIconColor ?? '#00f0ff'}
                swatches={UI_ACCENT_SWATCHES}
                onChange={(hex) => updateField('hudIconColor', hex)}
              />
              <ColorRow
                label="Camera Badge Color"
                hint={uiSettings.hudIconUniformColor !== false ? 'Synced' : '360/M/C/V'}
                value={
                  uiSettings.hudIconUniformColor !== false
                    ? uiSettings.hudIconColor ?? '#ffffff'
                    : uiSettings.hudIconBadgeColor ?? '#ff1744'
                }
                swatches={UI_ACCENT_SWATCHES}
                onChange={(hex) =>
                  onUiSettingsChange({
                    ...settingsRef.current,
                    hudIconUniformColor: false,
                    hudIconBadgeColor: hex,
                  })
                }
              />
            </div>

            <div
              className={`pt-2 border-t border-white/[0.08] space-y-2 ${
                locked ? 'pointer-events-none opacity-65' : ''
              }`}
            >
              <SliderRow
                label="Icon Neon Glow"
                description="How brightly the floating viewport action icons glow."
                value={uiSettings.hudIconGlowIntensity ?? 1.35}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.hudIconGlowIntensity ?? 1.35}
                min={0}
                max={2.5}
                step={0.05}
                unit="x"
                locked={locked}
                onChange={onIconGlowIntensity}
              />
              <SliderRow
                label="Icon Animation Speed"
                description="Speed of the breathing, wave, or pulse animation on icons."
                value={uiSettings.hudIconAnimSpeed ?? 1.15}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.hudIconAnimSpeed ?? 1.15}
                min={0.3}
                max={3.0}
                step={0.05}
                unit="x"
                rose
                locked={locked}
                onChange={onIconAnimSpeed}
              />
              <SliderRow
                label="Icon Size"
                description="Makes the floating viewport action buttons smaller or larger."
                value={uiSettings.quickHudIconScale ?? DEFAULT_UI_HUD_SETTINGS.quickHudIconScale ?? 1.0}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.quickHudIconScale ?? 1.0}
                min={0.75}
                max={1.45}
                step={0.05}
                unit="x"
                locked={locked}
                onChange={onQuickIconScale}
              />
              <SliderRow
                label="Icon Opacity"
                description="Controls how clear or subtle the floating icons look."
                value={uiSettings.quickHudOpacity ?? DEFAULT_UI_HUD_SETTINGS.quickHudOpacity ?? 0.96}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.quickHudOpacity ?? 0.96}
                min={0.35}
                max={1.0}
                step={0.05}
                locked={locked}
                onChange={onQuickOpacity}
              />
              <SliderRow
                label="Icon Stroke Weight"
                description="Adjusts the line thickness of the vector viewport icons."
                value={uiSettings.hudIconStrokeWidth ?? 1.65}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.hudIconStrokeWidth ?? 1.65}
                min={1.1}
                max={2.4}
                step={0.05}
                unit="px"
                locked={locked}
                onChange={onIconStrokeWidth}
              />
              <SliderRow
                label="Glass Disc Backing"
                description="Adjusts the dark frosted circle behind each floating button."
                value={Math.round((uiSettings.hudIconBgPlateOpacity ?? 0.52) * 100)}
                defaultValue={Math.round((DEFAULT_UI_HUD_SETTINGS.hudIconBgPlateOpacity ?? 0.52) * 100)}
                min={0}
                max={85}
                step={5}
                unit="%"
                locked={locked}
                onChange={onIconPlateOpacityPct}
              />
              <SliderRow
                label="Button Gap"
                description="Spacing between each floating quick-action icon."
                value={uiSettings.quickHudButtonGap ?? DEFAULT_UI_HUD_SETTINGS.quickHudButtonGap ?? 8}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.quickHudButtonGap ?? 8}
                min={4}
                max={20}
                step={1}
                unit="px"
                locked={locked}
                onChange={onQuickButtonGap}
              />
              <SliderRow
                label="Bottom Clearance"
                description="Lifts the quick-action buttons higher above the bottom screen edge."
                value={uiSettings.quickHudBottomOffset ?? DEFAULT_UI_HUD_SETTINGS.quickHudBottomOffset ?? 0}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.quickHudBottomOffset ?? 0}
                min={0}
                max={120}
                step={2}
                unit="px"
                locked={locked}
                onChange={onQuickBottomOffset}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FREE VIEW NEON PLAYER (PRESERVED INTACT) */}
      {subSection === 'player' && (
        <div className="space-y-3.5">
          <div className="space-y-2.5">
            <SectionLabel
              title="Neon Timeline Player"
              right={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updatePlayerField('enabled', !freeViewPlayer.enabled)}
                    className={`min-h-[22px] px-2 rounded-md border text-[9px] font-semibold transition-colors ${
                      freeViewPlayer.enabled
                        ? 'neon-btn-active'
                        : 'bg-white/[0.04] border-white/[0.08] text-zinc-400'
                    }`}
                  >
                    {freeViewPlayer.enabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={onResetFreeViewPlayer}
                    className="min-h-[22px] px-2 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[9px] font-medium text-zinc-200 inline-flex items-center gap-1 transition-colors"
                  >
                    <RotateCcw className="w-2.5 h-2.5 neon-cyan" />
                    <span>Reset</span>
                  </button>
                </div>
              }
            />

            <div className="rounded-xl bg-black/55 border border-white/[0.1] px-4 py-3.5 flex flex-col items-center gap-2">
              <div className="w-full flex items-center gap-2.5">
                <span
                  className="font-mono-tabular text-[11px] font-bold shrink-0"
                  style={{ color: freeViewPlayer.numberColor }}
                >
                  0:20
                </span>
                <div className="relative flex-1 h-4 flex items-center">
                  <div
                    className="w-full rounded-full"
                    style={{
                      height: `${Math.max(2, Math.min(5, freeViewPlayer.lineHeightPx))}px`,
                      backgroundColor: freeViewPlayer.trackBgColor,
                    }}
                  />
                  <div
                    className="absolute left-0 rounded-full"
                    style={{
                      width: '44%',
                      height: `${Math.max(2, Math.min(5, freeViewPlayer.lineHeightPx))}px`,
                      background: `linear-gradient(90deg, ${freeViewPlayer.lineColor}, #ffffff 70%, ${freeViewPlayer.dotColor})`,
                      boxShadow: `0 0 ${Math.round(4 + freeViewPlayer.lineGlowStrength * 4)}px ${freeViewPlayer.lineColor}`,
                    }}
                  />
                  <span
                    className="absolute rounded-full"
                    style={{
                      left: '44%',
                      width: `${Math.max(6, Math.min(14, freeViewPlayer.dotSizePx))}px`,
                      height: `${Math.max(6, Math.min(14, freeViewPlayer.dotSizePx))}px`,
                      transform: 'translateX(-50%)',
                      backgroundColor: freeViewPlayer.dotColor,
                      boxShadow: `0 0 ${Math.round(6 + freeViewPlayer.dotBloomIntensity * 6)}px ${freeViewPlayer.dotColor}`,
                    }}
                  />
                </div>
                <span
                  className="font-mono-tabular text-[11px] font-bold shrink-0"
                  style={{ color: freeViewPlayer.numberColor }}
                >
                  4:20
                </span>
              </div>
              <span className="text-[9px] text-zinc-400 text-center">
                Tap 4:20 for remaining · Double-tap times to jump · Tap ··· for quick controls
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <ToggleChip
                active={freeViewPlayer.onlyWhenDockCollapsed}
                label="Show Mode"
                stateText={freeViewPlayer.onlyWhenDockCollapsed ? 'HIDDEN UI' : 'ALWAYS'}
                onClick={() => {
                  const nextOnlyWhenCollapsed = !freeViewPlayer.onlyWhenDockCollapsed;
                  onFreeViewPlayerChange({
                    ...playerRef.current,
                    onlyWhenDockCollapsed: nextOnlyWhenCollapsed,
                    ...(nextOnlyWhenCollapsed ? {} : { onlyInFree360Cam: false }),
                  });
                }}
              />
              <ToggleChip
                active={freeViewPlayer.onlyInFree360Cam}
                label="Cam Filter"
                stateText={freeViewPlayer.onlyInFree360Cam ? '360° ONLY' : 'ALL'}
                onClick={() =>
                  updatePlayerField('onlyInFree360Cam', !freeViewPlayer.onlyInFree360Cam)
                }
              />
              <ToggleChip
                active={freeViewPlayer.draggable}
                label="Drag Position"
                stateText={freeViewPlayer.draggable ? 'ON' : 'LOCK'}
                onClick={() => updatePlayerField('draggable', !freeViewPlayer.draggable)}
              />
              <ToggleChip
                active={freeViewPlayer.interactiveSeek}
                label="Touch Seek"
                stateText={freeViewPlayer.interactiveSeek ? 'ON' : 'OFF'}
                onClick={() =>
                  updatePlayerField('interactiveSeek', !freeViewPlayer.interactiveSeek)
                }
              />
              <ToggleChip
                active={freeViewPlayer.neonAnimEnabled !== false}
                label="Flowing Light"
                stateText={freeViewPlayer.neonAnimEnabled !== false ? 'ON' : 'OFF'}
                onClick={() =>
                  updatePlayerField('neonAnimEnabled', !(freeViewPlayer.neonAnimEnabled !== false))
                }
              />
              <ToggleChip
                active={freeViewPlayer.showPlayPauseBtn}
                label="Play Icon"
                stateText={freeViewPlayer.showPlayPauseBtn ? 'ON' : 'OFF'}
                onClick={() =>
                  updatePlayerField('showPlayPauseBtn', !freeViewPlayer.showPlayPauseBtn)
                }
              />
            </div>

            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'Top', patch: { posX: 50, posY: 8.5 } },
                { label: 'Top-R', patch: { posX: 64, posY: 8.5, widthPct: 56 } },
                { label: 'Bottom', patch: { posX: 50, posY: 91 } },
                { label: 'Beside HUD', patch: { posX: 54, posY: 89, widthPct: 74 } },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onFreeViewPlayerChange({ ...freeViewPlayer, ...p.patch })}
                  className="min-h-[26px] px-1 rounded-md bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[8.5px] font-medium text-zinc-200 transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className={`pt-3 border-t border-white/[0.08] space-y-2 ${
              locked ? 'pointer-events-none opacity-65' : ''
            }`}
          >
            <SectionLabel title="Size &amp; Glow" />
            <SliderRow
              label="Position X"
              description="Moves the mini progress bar left or right on screen."
              value={freeViewPlayer.posX}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.posX}
              min={8}
              max={92}
              step={0.5}
              unit="%"
              locked={locked}
              onChange={(v) => updatePlayerField('posX', v)}
            />
            <SliderRow
              label="Position Y"
              description="Moves the mini progress bar up or down on screen."
              value={freeViewPlayer.posY}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.posY}
              min={6}
              max={94}
              step={0.5}
              unit="%"
              locked={locked}
              onChange={(v) => updatePlayerField('posY', v)}
            />
            <SliderRow
              label="Player Bar Width"
              description="How wide the mini timeline line stretches across the screen."
              value={freeViewPlayer.widthPct}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.widthPct}
              min={34}
              max={96}
              step={1}
              unit="vw"
              locked={locked}
              onChange={(v) => updatePlayerField('widthPct', v)}
            />
            <SliderRow
              label="Overall Scale"
              description="Makes the entire mini timeline bar smaller or larger."
              value={freeViewPlayer.scale}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.scale}
              min={0.7}
              max={1.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updatePlayerField('scale', v)}
            />
            <SliderRow
              label="Overall Opacity"
              description="Controls how clear or faded the mini timeline bar looks."
              value={freeViewPlayer.opacity}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.opacity}
              min={0.25}
              max={1.0}
              step={0.05}
              locked={locked}
              onChange={(v) => updatePlayerField('opacity', v)}
            />
            <SliderRow
              label="Line Thickness"
              description="Makes the glowing progress line thinner or thicker."
              value={freeViewPlayer.lineHeightPx}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.lineHeightPx}
              min={1}
              max={8}
              step={0.5}
              unit="px"
              locked={locked}
              onChange={(v) => updatePlayerField('lineHeightPx', v)}
            />
            <SliderRow
              label="Line Neon Glow"
              description="Brightness of the neon glow along the progress line."
              value={freeViewPlayer.lineGlowStrength}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.lineGlowStrength}
              min={0}
              max={3.0}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updatePlayerField('lineGlowStrength', v)}
            />
            <SliderRow
              label="Neon Light Flow Speed"
              description="How fast the shimmer light moves along the progress line."
              value={freeViewPlayer.neonAnimSpeed ?? DEFAULT_FREE_VIEW_PLAYER_CONFIG.neonAnimSpeed ?? 1.0}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.neonAnimSpeed ?? 1.0}
              min={0.25}
              max={3.5}
              step={0.05}
              unit="x"
              locked={locked || freeViewPlayer.neonAnimEnabled === false}
              onChange={(v) => updatePlayerField('neonAnimSpeed', v)}
            />
            <SliderRow
              label='Dot "•" Core Size'
              description="Size of the moving dot handle on the timeline line."
              value={freeViewPlayer.dotSizePx}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.dotSizePx}
              min={6}
              max={24}
              step={1}
              unit="px"
              rose
              locked={locked}
              onChange={(v) => updatePlayerField('dotSizePx', v)}
            />
            <SliderRow
              label='Dot "•" Neon Bloom Radius'
              description="How wide the glow circle spreads around the moving dot."
              value={freeViewPlayer.dotBloomSizePx}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.dotBloomSizePx}
              min={12}
              max={64}
              step={2}
              unit="px"
              rose
              locked={locked}
              onChange={(v) => updatePlayerField('dotBloomSizePx', v)}
            />
            <SliderRow
              label='Dot "•" Bloom Brightness'
              description="How bright the glow halo shines around the moving dot."
              value={freeViewPlayer.dotBloomIntensity}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.dotBloomIntensity}
              min={0}
              max={2.5}
              step={0.05}
              unit="x"
              rose
              locked={locked}
              onChange={(v) => updatePlayerField('dotBloomIntensity', v)}
            />
            <SliderRow
              label="Numbers Size (0:20 & 4:20)"
              description="Text size of the current time and total time numbers."
              value={freeViewPlayer.numberSizePx}
              defaultValue={DEFAULT_FREE_VIEW_PLAYER_CONFIG.numberSizePx}
              min={9}
              max={20}
              step={1}
              unit="px"
              locked={locked}
              onChange={(v) => updatePlayerField('numberSizePx', v)}
            />
          </div>

          <div className="pt-3 border-t border-white/[0.08] space-y-2">
            <SectionLabel title="Player Colors" />
            <div className="space-y-0">
              <ColorRow
                label="Neon Line Color"
                value={freeViewPlayer.lineColor}
                swatches={PLAYER_BAR_SWATCHES}
                onChange={(hex) => updatePlayerField('lineColor', hex)}
              />
              <ColorRow
                label='Dot "•" Bloom Color'
                value={freeViewPlayer.dotColor}
                swatches={PLAYER_BAR_SWATCHES}
                onChange={(hex) => updatePlayerField('dotColor', hex)}
              />
              <ColorRow
                label="Numbers Color"
                value={freeViewPlayer.numberColor}
                swatches={PLAYER_BAR_SWATCHES}
                onChange={(hex) => updatePlayerField('numberColor', hex)}
              />
              <ColorRow
                label="Unfilled Track Color"
                value={freeViewPlayer.trackBgColor}
                onChange={(hex) => updatePlayerField('trackBgColor', hex)}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: WINDOW & LAYOUT */}
      {subSection === 'window' && (
        <div className="space-y-3.5">
          <div className="space-y-2.5">
            <SectionLabel
              title="Window Position"
              right={
                <button
                  type="button"
                  onClick={onResetWindowPosition}
                  className="min-h-[22px] px-2 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[9px] font-medium text-zinc-200 inline-flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-2.5 h-2.5 neon-cyan" />
                  <span>Reset Pos</span>
                </button>
              }
            />

            <div className="grid grid-cols-3 gap-1.5">
              {WINDOW_SNAP_PRESETS.map((preset) => {
                const active = (uiSettings.windowSnapMode ?? 'top_right') === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUiSettingsChange({
                        ...settingsRef.current,
                        windowSnapMode: preset.id,
                        ...(preset.id !== 'free' ? { windowPosX: -1, windowPosY: -1 } : {}),
                      })
                    }
                    className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border transition-all ${
                      active
                        ? 'neon-btn-active'
                        : 'bg-white/[0.025] border-white/[0.08] text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                    }`}
                  >
                    <span className="relative w-8 h-5 rounded-[3px] border border-white/20 bg-black/45">
                      <span
                        className={`absolute w-1.5 h-1.5 rounded-[1px] ${preset.dotClass}`}
                        style={{
                          backgroundColor: active ? 'var(--ui-accent-color)' : 'rgba(255,255,255,0.45)',
                          boxShadow: active ? '0 0 6px var(--ui-accent-color)' : 'none',
                        }}
                      />
                    </span>
                    <span className="text-[9px] font-medium">{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <ToggleChip
                active={uiSettings.windowDraggable !== false}
                label="Drag Window"
                stateText={uiSettings.windowDraggable !== false ? 'ON' : 'LOCK'}
                onClick={() =>
                  updateField('windowDraggable', !(uiSettings.windowDraggable !== false))
                }
              />
              <ToggleChip
                active={uiSettings.windowDragHeaderOnly !== false}
                label="Drag Handle"
                stateText={uiSettings.windowDragHeaderOnly !== false ? 'HEADER' : 'FRAME'}
                onClick={() =>
                  updateField('windowDragHeaderOnly', !(uiSettings.windowDragHeaderOnly !== false))
                }
              />
              <ToggleChip
                active={uiSettings.windowEdgeSnap !== false}
                label="Edge Snap"
                stateText={uiSettings.windowEdgeSnap !== false ? 'ON' : 'OFF'}
                onClick={() => updateField('windowEdgeSnap', !(uiSettings.windowEdgeSnap !== false))}
              />
              <ToggleChip
                active={Boolean(uiSettings.windowCompactMode)}
                label="Compact Padding"
                stateText={uiSettings.windowCompactMode ? 'ON' : 'OFF'}
                onClick={() => updateField('windowCompactMode', !uiSettings.windowCompactMode)}
              />
            </div>
          </div>

          <div
            className={`pt-3 border-t border-white/[0.08] space-y-2 ${
              locked ? 'pointer-events-none opacity-65' : ''
            }`}
          >
            <SectionLabel
              title="Dimensions &amp; Scale"
              right={<LayoutTemplate className="w-3 h-3 neon-cyan" />}
            />
            <SliderRow
              label="Window Scale"
              description="Zooms the floating settings window smaller or larger."
              value={uiSettings.windowScale ?? DEFAULT_UI_HUD_SETTINGS.windowScale ?? 0.78}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.windowScale ?? 0.78}
              min={0.5}
              max={1.1}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={onWindowScale}
            />
            <SliderRow
              label="Window Width"
              description="Sets how wide the floating settings panel is."
              value={uiSettings.windowWidthPx ?? DEFAULT_UI_HUD_SETTINGS.windowWidthPx ?? 328}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.windowWidthPx ?? 328}
              min={250}
              max={400}
              step={4}
              unit="px"
              locked={locked}
              onChange={onWindowWidthPx}
            />
            <SliderRow
              label="Window Max Height"
              description="Maximum vertical height of the floating panel on screen."
              value={uiSettings.windowMaxHeightPct ?? DEFAULT_UI_HUD_SETTINGS.windowMaxHeightPct ?? 78}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.windowMaxHeightPct ?? 78}
              min={28}
              max={90}
              step={2}
              unit="%"
              locked={locked}
              onChange={onWindowMaxHeightPct}
            />
            <SliderRow
              label="Mobile HUD Size Scale"
              description="Makes floating HUD bars and buttons smaller or larger on phones."
              value={uiSettings.hudScale}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.hudScale}
              min={0.7}
              max={1.3}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={onHudScale}
            />
            <SliderRow
              label="Opacity While Dragging"
              description="Makes the window see-through while you drag it to view your scene behind."
              value={uiSettings.windowDragOpacity ?? DEFAULT_UI_HUD_SETTINGS.windowDragOpacity ?? 0.78}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.windowDragOpacity ?? 0.78}
              min={0.35}
              max={1.0}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={onWindowDragOpacity}
            />
            <SliderRow
              label="Edge Snap Distance"
              description="How far the window sits from screen edges when snapped."
              value={uiSettings.windowEdgeSnapMargin ?? DEFAULT_UI_HUD_SETTINGS.windowEdgeSnapMargin ?? 14}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.windowEdgeSnapMargin ?? 14}
              min={4}
              max={32}
              step={2}
              unit="px"
              locked={locked}
              onChange={onWindowEdgeSnapMargin}
            />
            <SliderRow
              label="Manual Pos X (Free)"
              description="Moves the floating window left or right in Free mode."
              value={Math.max(0, uiSettings.windowPosX ?? 0)}
              defaultValue={0}
              min={0}
              max={typeof window !== 'undefined' ? Math.max(120, window.innerWidth - 160) : 600}
              step={4}
              unit="px"
              locked={locked}
              onChange={onWindowPosX}
            />
            <SliderRow
              label="Manual Pos Y (Free)"
              description="Moves the floating window up or down in Free mode."
              value={Math.max(0, uiSettings.windowPosY ?? 48)}
              defaultValue={48}
              min={0}
              max={typeof window !== 'undefined' ? Math.max(160, window.innerHeight - 140) : 700}
              step={4}
              unit="px"
              locked={locked}
              onChange={onWindowPosY}
            />
          </div>
        </div>
      )}
    </div>
  );
});
