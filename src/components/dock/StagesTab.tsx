import React, { useCallback, useMemo, useState } from 'react';
import {
  Flame,
  Layers,
  Lock,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  CachedAssetEntry,
  DEFAULT_STAGE_PROPERTIES,
  StageAdvancedConfig,
  StageAutoLuminousConfig,
  StageFloorReflectionConfig,
  StagePropBillboardMode,
  StageProperties,
  StagePropTransformConfig,
} from '../../types';
import { translateMMDName } from '../../mmd/AutoTranslator';
import type { StagePropInfo } from '../../mmd/StageBuilder';
import {
  DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG,
  DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG,
  DEFAULT_STAGE_PROP_CONFIG,
  SHOWCASE_BACKGROUND_PRESETS,
  getShowcasePreset,
} from '../../mmd/StageThemes';
import { SliderRow } from './SliderRow';

export interface ImportedStageMorphItem {
  name: string;
  typeLabel: string;
  weight: number;
}

export interface ImportedStageStatsInfo {
  total: number;
  autoLuminousCount: number;
  morphCount: number;
  source: string;
}

export interface StagesTabProps {
  sectionMode?: 'all' | 'builtin' | 'custom';
  config: StageAdvancedConfig;
  onChange: (next: StageAdvancedConfig) => void;
  locked: boolean;
  onToggleLock: () => void;
  importedStageName: string | null;
  importedStageVMDName: string | null;
  importedStageMorphs: ImportedStageMorphItem[];
  importedStageStats: ImportedStageStatsInfo | null;
  importedStageProps?: StagePropInfo[];
  activeStagePropId?: string | null;
  onSelectStageProp?: (id: string | null) => void;
  stageImportMode?: 'replace' | 'add';
  onStageImportModeChange?: (mode: 'replace' | 'add') => void;
  loadedStageEntries?: { cacheId: string; name: string; kind: 'glb' | 'obj' | 'pmx' | 'x' }[];
  cachedAssets?: CachedAssetEntry[];
  onLoadCachedAsset?: (entry: CachedAssetEntry) => void;
  onDeleteCachedAsset?: (id: string) => void;
  onUploadStageFiles: (files: FileList | File[]) => void;
  onClearStageProp: () => void;
  onUploadStageVMD: (files: FileList | File[]) => void;
  onClearStageVMD: () => void;
  onStageMorphChange: (name: string, weight: number) => void;
  onResetStageMorphs: () => void;
}

const CARD = 'space-y-2.5 rounded-xl border border-white/[0.10] bg-black/50 p-2.5';
const LABEL = 'text-[10px] font-semibold uppercase tracking-[0.08em] text-white';
const SUB = 'text-[9.5px] text-zinc-400';
const SEG_ON = 'border-red-500/80 bg-red-500/15 text-white shadow-[0_0_12px_rgba(255,23,68,0.35)]';
const SEG_OFF = 'border-white/[0.12] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07] hover:text-white';

export const StagesTab: React.FC<StagesTabProps> = React.memo(
  ({
    sectionMode = 'all',
    config,
    onChange,
    locked,
    onToggleLock,
    importedStageName,
    importedStageVMDName,
    importedStageMorphs,
    importedStageStats,
    importedStageProps = [],
    activeStagePropId = null,
    onSelectStageProp,
    stageImportMode = 'replace',
    onStageImportModeChange,
    loadedStageEntries = [],
    cachedAssets = [],
    onLoadCachedAsset,
    onDeleteCachedAsset,
    onUploadStageFiles,
    onClearStageProp,
    onUploadStageVMD,
    onClearStageVMD,
    onStageMorphChange,
    onResetStageMorphs,
  }) => {
    const [morphSearch, setMorphSearch] = useState('');
    const stageProperties: StageProperties = config.kawaiiProperties ?? DEFAULT_STAGE_PROPERTIES;
    const activeShowcasePreset = getShowcasePreset(stageProperties.moodPresetId);
    const stageAutoLuminous: StageAutoLuminousConfig =
      config.stageAutoLuminous ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG;
    const floorReflection: StageFloorReflectionConfig =
      config.floorReflection ?? DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG;
    const stagePropTransform: StagePropTransformConfig =
      config.stagePropTransform ?? DEFAULT_STAGE_PROP_CONFIG;

    const filteredStageMorphs = useMemo(() => {
      const q = morphSearch.trim().toLowerCase();
      if (!q) return importedStageMorphs;
      return importedStageMorphs.filter(
        (m) => m.name.toLowerCase().includes(q) || m.typeLabel.toLowerCase().includes(q)
      );
    }, [importedStageMorphs, morphSearch]);

    const showBuiltin = sectionMode !== 'custom';
    const showCustom = sectionMode !== 'builtin';

    const stageHistory = useMemo(
      () => cachedAssets.filter((item) => item.kind === 'stage'),
      [cachedAssets]
    );
    const stageVmdHistory = useMemo(
      () => cachedAssets.filter((item) => item.kind === 'stage_vmd'),
      [cachedAssets]
    );

    const updateKawaiiProp = useCallback(
      <K extends keyof StageProperties>(key: K, value: StageProperties[K]) => {
        onChange({
          ...config,
          stageMode: 'kawaii360',
          kawaiiProperties: {
            ...stageProperties,
            [key]: value,
          },
        });
      },
      [config, onChange, stageProperties]
    );

    const updateAutoLuminous = useCallback(
      <K extends keyof StageAutoLuminousConfig>(key: K, value: StageAutoLuminousConfig[K]) => {
        onChange({
          ...config,
          stageAutoLuminous: {
            ...stageAutoLuminous,
            [key]: value,
          },
        });
      },
      [config, onChange, stageAutoLuminous]
    );

    const handleResetAutoLuminous = useCallback(() => {
      onChange({
        ...config,
        stageAutoLuminous: { ...DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG },
      });
    }, [config, onChange]);

    const updateFloorReflection = useCallback(
      <K extends keyof StageFloorReflectionConfig>(key: K, value: StageFloorReflectionConfig[K]) => {
        onChange({
          ...config,
          floorReflection: {
            ...floorReflection,
            [key]: value,
          },
        });
      },
      [config, onChange, floorReflection]
    );

    const handleResetFloorReflection = useCallback(() => {
      onChange({
        ...config,
        floorReflection: { ...DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG },
      });
    }, [config, onChange]);

    const activePropInfo = useMemo(() => {
      if (importedStageProps.length === 0) return null;
      return importedStageProps.find((p) => p.id === activeStagePropId) ?? importedStageProps[0];
    }, [activeStagePropId, importedStageProps]);

    const updatePropTransform = useCallback(
      <K extends keyof StagePropTransformConfig>(key: K, value: StagePropTransformConfig[K]) => {
        onChange({
          ...config,
          stagePropTransform: {
            ...stagePropTransform,
            [key]: value,
          },
        });
      },
      [config, onChange, stagePropTransform]
    );

    const handleResetPropTransform = useCallback(() => {
      onChange({
        ...config,
        stagePropTransform: { ...DEFAULT_STAGE_PROP_CONFIG },
      });
    }, [config, onChange]);

    const handleResetStage = useCallback(() => {
      const def = SHOWCASE_BACKGROUND_PRESETS[0];
      onChange({
        ...config,
        stageMode: 'kawaii360',
        kawaiiBackdrop: 'obsidian',
        kawaiiFloorFog: false,
        kawaiiProperties: {
          ...stageProperties,
          moodPresetId: def.id,
          floorAmbient: 0.56,
          spotlightIntensity: 1.0,
          neonGlow: 0.9,
          keyLightWarmth: def.keyLightWarmth,
          floorGlossiness: 0.38,
          skyBrightness: 1.0,
          floorPattern: 'clean',
          daisVisible: def.ringVisible,
          customTintEnabled: false,
          customNeonColor: def.rimColor,
          floorTintEnabled: false,
          floorCustomColor: def.floorColor,
          skyTintEnabled: false,
          skyCustomTopColor: def.bgTop,
          skyCustomHorizonColor: def.bgHorizon,
          stageScale: 1.0,
        },
      });
    }, [config, onChange, stageProperties]);

    const handleResetCustomAll = useCallback(() => {
      onChange({
        ...config,
        stageAutoLuminous: { ...DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG },
        floorReflection: { ...DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG },
        stagePropTransform: { ...DEFAULT_STAGE_PROP_CONFIG },
      });
    }, [config, onChange]);

    return (
      <div className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
          <div className="min-w-0">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
              {sectionMode === 'custom' ? 'Custom Stages' : 'Showcase Backgrounds'}
            </h3>
            <p className="text-[9.5px] text-zinc-400 mt-0.5 leading-snug">
              {sectionMode === 'custom'
                ? 'Import PC MMD stages (.pmx/.x/.glb/.zip), Stage VMD/Light, AutoLuminous & Mirror Floor'
                : 'Ultra-lightweight 60fps studio cyclorama backgrounds with flattering 3-point lighting'}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={sectionMode === 'custom' ? handleResetCustomAll : handleResetStage}
              className="min-h-[24px] px-2 rounded-lg border border-white/[0.10] bg-white/[0.03] hover:bg-white/[0.08] text-zinc-300 text-[9.5px] font-medium flex items-center gap-1 transition-colors"
              title="Reset stage settings to default"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Reset
            </button>
            <button
              onClick={onToggleLock}
              className={`min-h-[24px] px-2 rounded-lg text-[9.5px] font-medium border flex items-center gap-1 transition-colors ${
                locked ? SEG_OFF : SEG_ON
              }`}
            >
              {locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
              <span>{locked ? 'Locked' : 'Unlocked'}</span>
            </button>
          </div>
        </div>

        {/* Simple 60fps Dance Showcase Backgrounds & Studio Lighting */}
        {showBuiltin && (
          <div className="space-y-2.5">
            <div className={CARD}>
              <div className="flex items-center justify-between">
                <span className={LABEL}>Background Studio</span>
                <span className="text-[9px] text-zinc-400 font-mono-tabular">60 FPS</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SHOWCASE_BACKGROUND_PRESETS.map((preset) => {
                  const active = activeShowcasePreset.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={locked}
                      onClick={() =>
                        onChange({
                          ...config,
                          stageMode: "kawaii360",
                          kawaiiBackdrop: "obsidian",
                          kawaiiProperties: {
                            ...stageProperties,
                            moodPresetId: preset.id,
                            keyLightWarmth: preset.keyLightWarmth,
                            daisVisible: preset.ringVisible,
                            floorPattern: preset.gridVisible ? "grid" : "clean",
                            customTintEnabled: false,
                            customNeonColor: preset.ringColor,
                            floorTintEnabled: false,
                            floorCustomColor: preset.floorColor,
                            skyTintEnabled: false,
                            skyCustomTopColor: preset.bgTop,
                            skyCustomHorizonColor: preset.bgHorizon,
                            spotlightIntensity: 1.0,
                            neonGlow: 0.9,
                            skyBrightness: 1.0,
                          },
                        })
                      }
                      className={`group flex items-center gap-2 rounded-lg border px-2 py-2 text-left transition-all disabled:opacity-50 ${
                        active ? SEG_ON : SEG_OFF
                      }`}
                    >
                      <span
                        className="h-7 w-7 shrink-0 rounded-md border border-white/25"
                        style={{ background: preset.swatch }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10.5px] font-semibold truncate text-white">
                          {preset.label}
                        </span>
                        <span className="block text-[8.5px] text-zinc-400 truncate leading-tight mt-0.5">
                          {preset.subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => updateKawaiiProp("daisVisible", !(stageProperties.daisVisible ?? true))}
                  className={`min-h-[26px] rounded-lg border text-[10px] font-medium transition-colors ${
                    (stageProperties.daisVisible ?? true) ? SEG_ON : SEG_OFF
                  }`}
                >
                  Stage Ring {(stageProperties.daisVisible ?? true) ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() =>
                    updateKawaiiProp(
                      "floorPattern",
                      stageProperties.floorPattern === "grid" ? "clean" : "grid"
                    )
                  }
                  className={`min-h-[26px] rounded-lg border text-[10px] font-medium transition-colors ${
                    stageProperties.floorPattern === "grid" ? SEG_ON : SEG_OFF
                  }`}
                >
                  Floor Grid {stageProperties.floorPattern === "grid" ? "On" : "Off"}
                </button>
              </div>
            </div>

            <div className={CARD}>
              <span className={LABEL}>Showcase Lighting</span>
              <SliderRow
                label="Key Light"
                description="Main front beauty light illuminating the dancer."
                value={stageProperties.spotlightIntensity ?? 1.0}
                defaultValue={1.0}
                min={0.2}
                max={2.0}
                step={0.05}
                unit="x"
                locked={locked}
                onChange={(v) => updateKawaiiProp("spotlightIntensity", v)}
              />
              <SliderRow
                label="Rim Separation"
                description="Backlight edge glow separating hair and silhouette."
                value={stageProperties.neonGlow ?? 0.9}
                defaultValue={0.9}
                min={0.0}
                max={2.0}
                step={0.05}
                unit="x"
                locked={locked}
                onChange={(v) => updateKawaiiProp("neonGlow", v)}
              />
              <SliderRow
                label="Key Warmth"
                description="Balance between crisp studio white and soft warm tungsten."
                value={stageProperties.keyLightWarmth ?? 0.42}
                defaultValue={0.42}
                min={0.0}
                max={1.0}
                step={0.02}
                locked={locked}
                onChange={(v) => updateKawaiiProp("keyLightWarmth", v)}
              />
              <SliderRow
                label="Backdrop Brightness"
                description="Brightness of the seamless cyclorama studio wall."
                value={stageProperties.skyBrightness ?? 1.0}
                defaultValue={1.0}
                min={0.25}
                max={1.8}
                step={0.05}
                unit="x"
                locked={locked}
                onChange={(v) => updateKawaiiProp("skyBrightness", v)}
              />
              <SliderRow
                label="Floor Smoothness"
                description="Matte studio floor vs subtle satin highlight."
                value={stageProperties.floorGlossiness ?? 0.38}
                defaultValue={0.38}
                min={0.0}
                max={1.0}
                step={0.02}
                locked={locked}
                onChange={(v) => updateKawaiiProp("floorGlossiness", v)}
              />
              <SliderRow
                label="Floor Fill"
                description="Soft bounce light on floor and lower legs."
                value={stageProperties.floorAmbient ?? 0.56}
                defaultValue={0.56}
                min={0.1}
                max={1.0}
                step={0.02}
                locked={locked}
                onChange={(v) => updateKawaiiProp("floorAmbient", v)}
              />
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.08]">
                <label className="flex items-center gap-2 text-[10px] text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(stageProperties.customTintEnabled)}
                    disabled={locked}
                    onChange={(e) => updateKawaiiProp("customTintEnabled", e.target.checked)}
                    className="accent-red-500"
                  />
                  <span>Custom Rim Color</span>
                </label>
                {stageProperties.customTintEnabled && (
                  <input
                    type="color"
                    value={stageProperties.customNeonColor || "#ff1744"}
                    disabled={locked}
                    onChange={(e) => updateKawaiiProp("customNeonColor", e.target.value)}
                    className="h-6 w-10 rounded border border-white/20 bg-transparent cursor-pointer"
                  />
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-[10px] text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(stageProperties.floorTintEnabled)}
                    disabled={locked}
                    onChange={(e) => updateKawaiiProp("floorTintEnabled", e.target.checked)}
                    className="accent-red-500"
                  />
                  <span>Custom Floor Color</span>
                </label>
                {stageProperties.floorTintEnabled && (
                  <input
                    type="color"
                    value={stageProperties.floorCustomColor || "#0c0c10"}
                    disabled={locked}
                    onChange={(e) => updateKawaiiProp("floorCustomColor", e.target.value)}
                    className="h-6 w-10 rounded border border-white/20 bg-transparent cursor-pointer"
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* CUSTOM STAGES: 3D Stage Prop Import (.pmx / .pmd / .x / .glb / .obj / .zip) + PC MMD AutoLuminous */}
        {showCustom && (
          <>
        <div className="space-y-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/30">
          <div className="flex items-center justify-between gap-1.5">
            <span className="metallic-title-plate text-[10px] font-semibold">
              <Layers className="w-3 h-3" /> Import Stage
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {onStageImportModeChange && (
                <>
                  <button
                    onClick={() => onStageImportModeChange('replace')}
                    className={`min-h-[20px] px-1.5 rounded text-[9px] font-semibold border transition-colors ${
                      stageImportMode === 'replace'
                        ? 'border-white bg-zinc-800/90 neon-cyan'
                        : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
                    }`}
                  >
                    Replace
                  </button>
                  <button
                    onClick={() => onStageImportModeChange('add')}
                    className={`min-h-[20px] px-1.5 rounded text-[9px] font-semibold border flex items-center gap-0.5 transition-colors ${
                      stageImportMode === 'add'
                        ? 'border-white bg-zinc-800/90 neon-cyan'
                        : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
                    }`}
                  >
                    <Plus className="w-2.5 h-2.5" />
                    <span>Add</span>
                  </button>
                </>
              )}
              {importedStageName && (
                <button
                  onClick={onClearStageProp}
                  className="min-h-[20px] px-1.5 rounded border border-white/40 bg-[#0d1016] neon-ui text-[9px] flex items-center gap-0.5"
                >
                  <Trash2 className="w-2.5 h-2.5" /> Clear
                </button>
              )}
            </div>
          </div>

          <label className="w-full min-h-[28px] px-2.5 rounded bg-[#0d1016] border border-white/45 hover:border-white flex items-center justify-between gap-2 cursor-pointer text-[10px] font-semibold neon-cyan transition-colors">
            <span className="truncate">
              {importedStageName
                ? `Loaded: ${importedStageName}`
                : stageImportMode === 'add'
                  ? 'Add Stage (.pmx / .pmd / .x / .glb / .zip)'
                  : 'Import Stage (.pmx / .pmd / .x / .glb / .zip)'}
            </span>
            <span className="shrink-0">Browse</span>
            <input
              type="file"
              multiple
              accept=".glb,.gltf,.obj,.pmx,.pmd,.x,.zip,.vmd,.png,.jpg,.jpeg,.webp,.bmp,.tga,.spa,.sph"
              onChange={(e) => {
                if (e.target.files?.length) {
                  onUploadStageFiles(e.target.files);
                }
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>

          {importedStageName && importedStageStats && (
            <div className="flex flex-wrap items-center justify-between gap-1 px-2 py-1 rounded bg-[#0d1016] border border-white/20 text-[9.5px]">
              <span className="neon-cyan font-semibold">
                {importedStageStats.source} · {importedStageStats.total} Mats
              </span>
              <span className="neon-pink font-semibold">
                AutoLuminous: {importedStageStats.autoLuminousCount} · Morphs: {importedStageStats.morphCount}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() =>
                onChange({
                  ...config,
                  tvScreenMode: (config.tvScreenMode ?? 'live') === 'live' ? 'original' : 'live',
                })
              }
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border transition-colors ${
                (config.tvScreenMode ?? 'live') === 'live'
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-70'
              }`}
              title="Switch screen.bmp materials between live recursive camera feed and original image file"
            >
              TV Screen: {(config.tvScreenMode ?? 'live') === 'live' ? 'Live' : 'Original'}
            </button>
            <button
              onClick={() =>
                onChange({
                  ...config,
                  tvScreenFit: (config.tvScreenFit ?? 'cover') === 'cover' ? 'stretch' : 'cover',
                })
              }
              disabled={(config.tvScreenMode ?? 'live') !== 'live'}
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border transition-colors disabled:opacity-45 ${
                (config.tvScreenFit ?? 'cover') === 'cover'
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-75'
              }`}
              title="Cover crops viewport to match the TV quad aspect ratio without stretching; Stretch maps full UV 0..1"
            >
              TV Aspect: {(config.tvScreenFit ?? 'cover') === 'cover' ? 'Cover' : 'Stretch'}
            </button>
          </div>

          {/* Loaded ZIP / Multi-Stage Entries */}
          {loadedStageEntries.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-white/15">
              <div className="text-[9px] font-semibold neon-cyan opacity-85">
                Loaded Stage Files ({loadedStageEntries.length})
              </div>
              <div className="flex flex-col gap-0.5">
                {loadedStageEntries.map((entry) => {
                  const stem = translateMMDName(entry.name.replace(/\.(pmx|pmd|glb|gltf|obj|x)$/i, ''), 'stage');
                  const matchedCached = stageHistory.find((c) => c.id === entry.cacheId);
                  return (
                    <button
                      key={`stage-pack-${entry.cacheId}`}
                      onClick={() => {
                        if (matchedCached && onLoadCachedAsset) {
                          onLoadCachedAsset(matchedCached);
                        } else if (onLoadCachedAsset) {
                          onLoadCachedAsset({
                            id: entry.cacheId,
                            name: entry.name,
                            kind: 'stage',
                            sizeBytes: 0,
                            createdAt: Date.now(),
                          });
                        }
                      }}
                      className="w-full px-2 py-1 rounded bg-[#0d1016] border border-white/20 hover:border-white/55 text-left flex items-center justify-between gap-1.5"
                    >
                      <span className="text-[9.5px] font-medium neon-ui truncate">{stem}</span>
                      <span className="text-[8.5px] font-mono-tabular neon-cyan shrink-0 uppercase">
                        {stageImportMode === 'add' ? '+ Add' : entry.kind}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Separated Stage History (All items visible, compact text) */}
          {stageHistory.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-white/15">
              <div className="text-[9px] font-semibold neon-ui/80">
                Stage History ({stageHistory.length})
              </div>
              <div className="flex flex-col gap-0.5">
                {stageHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-[#0d1016]/90 border border-white/15"
                  >
                    <button
                      onClick={() => onLoadCachedAsset?.(item)}
                      className="flex-1 min-w-0 text-left bg-transparent py-0.5 flex items-center justify-between gap-1.5"
                    >
                      <span className="text-[9.5px] font-medium neon-ui truncate">
                        {translateMMDName(item.name.replace(/\.(pmx|pmd|glb|gltf|obj|x)$/i, ''), 'stage')}
                      </span>
                      <span className="text-[8.5px] neon-cyan font-mono-tabular opacity-75 shrink-0">
                        {(item.sizeBytes / (1024 * 1024)).toFixed(1)}M
                      </span>
                    </button>
                    {onDeleteCachedAsset && (
                      <button
                        onClick={() => onDeleteCachedAsset(item.id)}
                        aria-label={`Delete ${item.name}`}
                        className="p-0.5 neon-ui opacity-70 hover:opacity-100 shrink-0 bg-transparent"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stage VMD Motion / Light Track */}
          <div className="flex items-center gap-1">
            <label className="flex-1 min-w-0 min-h-[26px] px-2 rounded bg-[#0d1016] border border-white/35 hover:border-white flex items-center justify-between gap-2 cursor-pointer text-[10px] font-semibold neon-cyan">
              <span className="truncate">
                {importedStageVMDName ? `Stage VMD: ${importedStageVMDName}` : 'Load Stage VMD / Light (.vmd / .zip)'}
              </span>
              <span className="shrink-0">Browse</span>
              <input
                type="file"
                multiple
                accept=".vmd,.zip"
                onChange={(e) => {
                  if (e.target.files?.length) onUploadStageVMD(e.target.files);
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>
            {importedStageVMDName && (
              <button
                onClick={onClearStageVMD}
                className="min-h-[26px] px-2 rounded border border-white/40 bg-[#0d1016] neon-pink text-[9.5px] font-semibold shrink-0"
              >
                Clear
              </button>
            )}
          </div>

          {stageVmdHistory.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-white/15">
              <div className="text-[9px] font-semibold neon-ui/80">
                Stage VMD History ({stageVmdHistory.length})
              </div>
              <div className="flex flex-col gap-0.5">
                {stageVmdHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-[#0d1016]/90 border border-white/15"
                  >
                    <button
                      onClick={() => onLoadCachedAsset?.(item)}
                      className="flex-1 min-w-0 text-left bg-transparent py-0.5 flex items-center justify-between gap-1.5"
                    >
                      <span className="text-[9.5px] font-medium neon-ui truncate">
                        {translateMMDName(item.name, 'stage_vmd')}
                      </span>
                      <span className="text-[8.5px] neon-cyan font-mono-tabular opacity-75 shrink-0">
                        {(item.sizeBytes / 1024).toFixed(0)}K
                      </span>
                    </button>
                    {onDeleteCachedAsset && (
                      <button
                        onClick={() => onDeleteCachedAsset(item.id)}
                        aria-label={`Delete ${item.name}`}
                        className="p-0.5 neon-ui opacity-70 hover:opacity-100 shrink-0 bg-transparent"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* PC MMD AutoLuminous, Lighting, Grounding & Morphs (32 Properties) */}
        <div className="space-y-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
          <div className="flex items-center justify-between gap-1">
            <span className="metallic-title-plate text-[10px] font-bold">
              <Sparkles className="w-3 h-3" /> PC MMD AutoLuminous &amp; Stage Fidelity (29)
            </span>
            <button
              onClick={handleResetAutoLuminous}
              className="min-h-[20px] px-1.5 rounded border border-white/35 bg-[#0d1016] neon-ui text-[9px] flex items-center gap-0.5 shrink-0"
              title="Reset all 29 AutoLuminous, neon bloom & stair properties"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Reset AL
            </button>
          </div>

          {/* 6 Toggle Switches */}
          <div className="grid grid-cols-3 gap-1">
            <button
              onClick={() => updateAutoLuminous('enabled', !stageAutoLuminous.enabled)}
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border ${
                stageAutoLuminous.enabled
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
              }`}
            >
              AutoLuminous: {stageAutoLuminous.enabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => updateAutoLuminous('stageShadowReceive', !stageAutoLuminous.stageShadowReceive)}
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border ${
                stageAutoLuminous.stageShadowReceive
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
              }`}
            >
              Shadows: {stageAutoLuminous.stageShadowReceive ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => updateAutoLuminous('fallbackNeonDetect', !stageAutoLuminous.fallbackNeonDetect)}
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border ${
                stageAutoLuminous.fallbackNeonDetect
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
              }`}
            >
              Name Neon: {stageAutoLuminous.fallbackNeonDetect ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <button
              onClick={() =>
                updateAutoLuminous(
                  'preserveOriginalColors',
                  stageAutoLuminous.preserveOriginalColors === false
                )
              }
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border ${
                stageAutoLuminous.preserveOriginalColors !== false
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
              }`}
            >
              Keep Stage Colors: {stageAutoLuminous.preserveOriginalColors !== false ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() =>
                updateAutoLuminous('doubleSidedStage', !stageAutoLuminous.doubleSidedStage)
              }
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border ${
                stageAutoLuminous.doubleSidedStage
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
              }`}
            >
              2-Sided Walls: {stageAutoLuminous.doubleSidedStage ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => updateAutoLuminous('autoGroundStairs', stageAutoLuminous.autoGroundStairs === false)}
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border ${
                stageAutoLuminous.autoGroundStairs !== false
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
              }`}
            >
              Auto Stair Ground: {stageAutoLuminous.autoGroundStairs !== false ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Precision Sliders */}
          <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
            <SliderRow
              label="Neutral Light Balance"
              description="Prevents warm/colored character shader tints from overwriting custom imported stage colors (1.00 = true white)."
              value={stageAutoLuminous.neutralLightBalance ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.neutralLightBalance}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.neutralLightBalance}
              min={0}
              max={1.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updateAutoLuminous('neutralLightBalance', v)}
            />
            <SliderRow
              label="DirectX (.x) Emissive Fidelity"
              description="Balances baked .x emissive glow against AutoLuminous bloom so glowing walls stay vibrant without blowing out."
              value={stageAutoLuminous.xEmissiveFidelity ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.xEmissiveFidelity}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.xEmissiveFidelity}
              min={0}
              max={1.5}
              step={0.05}
              unit="x"
              rose
              locked={locked}
              onChange={(v) => updateAutoLuminous('xEmissiveFidelity', v)}
            />
            <SliderRow
              label="AutoLuminous Glow Intensity"
              description="HDR radiance strength for PC MMD glowing lamps, LEDs & neon signs (SpecPower > threshold)."
              value={stageAutoLuminous.intensity}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.intensity}
              min={0}
              max={5.0}
              step={0.05}
              unit="x"
              rose
              locked={locked}
              onChange={(v) => updateAutoLuminous('intensity', v)}
            />
            <SliderRow
              label="Specular Power Threshold"
              description="PC MMD AutoLuminous trigger cutoff (PC MMD default = 100; lower lets softer neons glow)."
              value={stageAutoLuminous.powerThreshold}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.powerThreshold}
              min={10}
              max={150}
              step={1}
              locked={locked}
              onChange={(v) => updateAutoLuminous('powerThreshold', v)}
            />
            <SliderRow
              label="Glow Power Curve"
              description="Shapes how fast brightness climbs above threshold (smooth gradient vs crisp neon punch)."
              value={stageAutoLuminous.powerCurve}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.powerCurve}
              min={0.4}
              max={2.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updateAutoLuminous('powerCurve', v)}
            />
            <SliderRow
              label="Neon Saturation"
              description="Boosts color richness of emitting neon signs & stage light bars."
              value={stageAutoLuminous.saturation}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.saturation}
              min={0.5}
              max={2.0}
              step={0.05}
              unit="x"
              rose
              locked={locked}
              onChange={(v) => updateAutoLuminous('saturation', v)}
            />
            <SliderRow
              label="PMX Ambient RGB Boost"
              description="Multiplies authored PMX ambient material color so stage walls aren't pitch black."
              value={stageAutoLuminous.ambientBoost}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.ambientBoost}
              min={0}
              max={2.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updateAutoLuminous('ambientBoost', v)}
            />
            <SliderRow
              label="Diffuse Tint Mix"
              description="Blends PMX/DirectX material diffuse tint onto stage textures."
              value={stageAutoLuminous.diffuseTintMix}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.diffuseTintMix}
              min={0}
              max={1.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updateAutoLuminous('diffuseTintMix', v)}
            />
            <SliderRow
              label="Sphere Map (.spa/.sph)"
              description="Controls metallic/glossy additive (.spa) and multiply (.sph) stage reflections."
              value={stageAutoLuminous.sphereMapStrength}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.sphereMapStrength}
              min={0}
              max={2.0}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updateAutoLuminous('sphereMapStrength', v)}
            />
            <SliderRow
              label="Stage Shadow / Toon Lift"
              description="Raises brightness inside shadowed stage corners so textures remain clearly visible."
              value={stageAutoLuminous.toonShadowLift}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.toonShadowLift}
              min={0}
              max={1.0}
              step={0.05}
              locked={locked}
              onChange={(v) => updateAutoLuminous('toonShadowLift', v)}
            />
            <SliderRow
              label="Stage Exposure"
              description="Overall luminance multiplier across the entire imported 3D stage."
              value={stageAutoLuminous.stageExposure}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageExposure}
              min={0.3}
              max={2.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updateAutoLuminous('stageExposure', v)}
            />
            <SliderRow
              label="VMD Light Track Mix"
              description="Blends dynamic spotlight color & angle keyframes from VMD Light tracks onto dancer & stage."
              value={stageAutoLuminous.vmdLightStrength}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.vmdLightStrength}
              min={0}
              max={2.0}
              step={0.05}
              unit="x"
              rose
              locked={locked}
              onChange={(v) => updateAutoLuminous('vmdLightStrength', v)}
            />
            <SliderRow
              label="Stage Morph Speed"
              description="Playback multiplier for Stage VMD Bone, Material & AutoLuminous slider morphs."
              value={stageAutoLuminous.stageMorphSpeed}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageMorphSpeed}
              min={0.25}
              max={3.0}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updateAutoLuminous('stageMorphSpeed', v)}
            />
            <SliderRow
              label="Imported Stage Scale"
              description="Resizes the imported stage world uniformly around stage center (1.0x = exact MMD scale)."
              value={stageAutoLuminous.stageScale}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageScale}
              min={0.25}
              max={2.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updateAutoLuminous('stageScale', v)}
            />
            <SliderRow
              label="Stage Floor Height Offset"
              description="Raises or lowers the imported stage relative to the dancer's feet (meters)."
              value={stageAutoLuminous.stageOffsetY}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageOffsetY}
              min={-3.0}
              max={3.0}
              step={0.05}
              unit="m"
              locked={locked}
              onChange={(v) => updateAutoLuminous('stageOffsetY', v)}
            />
            <SliderRow
              label="Stage Color Saturation"
              description="Lifts dull or washed-out stage textures with richer color saturation."
              value={stageAutoLuminous.stageColorSaturation ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageColorSaturation}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageColorSaturation}
              min={0.5}
              max={2.2}
              step={0.04}
              unit="x"
              rose
              locked={locked}
              onChange={(v) => updateAutoLuminous('stageColorSaturation', v)}
            />
            <SliderRow
              label="Stage Contrast"
              description="Deepens shadows and brightens stage architectural detail against flat gray lighting."
              value={stageAutoLuminous.stageContrast ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageContrast}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageContrast}
              min={0.75}
              max={1.65}
              step={0.02}
              unit="x"
              locked={locked}
              onChange={(v) => updateAutoLuminous('stageContrast', v)}
            />
            <SliderRow
              label="Neon Light Amplifier"
              description="Boosts vivid glowing color radiance of stage lights and emissive strips without white washout."
              value={stageAutoLuminous.neonAmplifier ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.neonAmplifier}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.neonAmplifier}
              min={0.5}
              max={4.0}
              step={0.05}
              unit="x"
              rose
              locked={locked}
              onChange={(v) => updateAutoLuminous('neonAmplifier', v)}
            />
            <SliderRow
              label="Anti-White Hue Preserve"
              description="Locks bright AutoLuminous & ACES bloom hues so high neon intensity stays colorful instead of turning pure white."
              value={stageAutoLuminous.antiWhitePreserve ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.antiWhitePreserve}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.antiWhitePreserve}
              min={0}
              max={1.0}
              step={0.02}
              rose
              locked={locked}
              onChange={(v) => updateAutoLuminous('antiWhitePreserve', v)}
            />
            <SliderRow
              label="Stage Bloom Boost"
              description="Amplifies glowing AutoLuminous halo strength around stage lamps and neon strips."
              value={stageAutoLuminous.stageBloomBoost ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageBloomBoost}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageBloomBoost}
              min={0.2}
              max={3.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={(v) => updateAutoLuminous('stageBloomBoost', v)}
            />
            <SliderRow
              label="Stage Bloom Spread"
              description="Controls halo radius width around glowing neon signs and stage tubes."
              value={stageAutoLuminous.stageBloomSpread ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageBloomSpread}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stageBloomSpread}
              min={0.1}
              max={1.5}
              step={0.03}
              locked={locked}
              onChange={(v) => updateAutoLuminous('stageBloomSpread', v)}
            />
            <SliderRow
              label="Stair Max Climb Height"
              description="Maximum step/platform height above floor that characters automatically climb onto instead of spawning inside stairs."
              value={stageAutoLuminous.stairMaxClimb ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stairMaxClimb}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stairMaxClimb}
              min={0.3}
              max={4.0}
              step={0.05}
              unit="m"
              locked={locked}
              onChange={(v) => updateAutoLuminous('stairMaxClimb', v)}
            />
            <SliderRow
              label="Stair Step Smoothness"
              description="Controls how smoothly dancers glide up and down multi-step staircases."
              value={stageAutoLuminous.stairStepSmoothness ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stairStepSmoothness}
              defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.stairStepSmoothness}
              min={2}
              max={35}
              step={1}
              locked={locked}
              onChange={(v) => updateAutoLuminous('stairStepSmoothness', v)}
            />
          </div>

          <div className="pt-1.5 mt-1 border-t border-white/15 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-bold neon-cyan tracking-wide">
                PC MMD ObjectLuminous
              </span>
              <div className="flex items-center gap-1">
                {importedStageProps.length > 0 && (
                  <button
                    onClick={() =>
                      updateAutoLuminous(
                        'objectLuminousTarget',
                        stageAutoLuminous.objectLuminousTarget === 'selected_prop'
                          ? 'stage'
                          : 'selected_prop'
                      )
                    }
                    disabled={locked || !stageAutoLuminous.objectLuminousEnabled}
                    className={`min-h-[20px] px-1.5 rounded text-[9px] font-semibold border disabled:opacity-40 ${
                      stageAutoLuminous.objectLuminousTarget === 'selected_prop'
                        ? 'border-cyan-300/70 bg-cyan-950/50 text-cyan-200'
                        : 'border-white/25 bg-[#0d1016] neon-ui'
                    }`}
                    title="Apply ObjectLuminous to whole stage or only the selected prop in Stage Props below"
                  >
                    {stageAutoLuminous.objectLuminousTarget === 'selected_prop'
                      ? 'Selected Prop'
                      : 'Whole Stage'}
                  </button>
                )}
                <button
                  onClick={() =>
                    updateAutoLuminous(
                      'objectLuminousEnabled',
                      !stageAutoLuminous.objectLuminousEnabled
                    )
                  }
                  disabled={locked}
                  className={`min-h-[20px] px-1.5 rounded text-[9px] font-semibold border disabled:opacity-40 ${
                    stageAutoLuminous.objectLuminousEnabled
                      ? 'border-white bg-zinc-800/85 neon-cyan'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
                  }`}
                >
                  {stageAutoLuminous.objectLuminousEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
            <p className="text-[9px] text-white/55 leading-snug">
              Makes stage objects glow using their own colors even when SpecPower ≤ 100 (like Soboro&apos;s ObjectLuminous.fx).
            </p>
            <div className="space-y-1.5">
              <SliderRow
                label="ObjectLuminous Intensity"
                description="Self-lit glow strength on ObjectLuminous surfaces without washing out colors."
                value={
                  stageAutoLuminous.objectLuminousIntensity ??
                  DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.objectLuminousIntensity ??
                  0.95
                }
                defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.objectLuminousIntensity ?? 0.95}
                min={0.0}
                max={3.0}
                step={0.05}
                unit="x"
                locked={locked || !stageAutoLuminous.objectLuminousEnabled}
                onChange={(v) => updateAutoLuminous('objectLuminousIntensity', v)}
              />
              <SliderRow
                label="ObjectLuminous Luma Cutoff"
                description="Keeps dark walls/frames unlit while bright lamps, tiles, and panels glow."
                value={
                  stageAutoLuminous.objectLuminousThreshold ??
                  DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.objectLuminousThreshold ??
                  0.08
                }
                defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.objectLuminousThreshold ?? 0.08}
                min={0.0}
                max={0.9}
                step={0.02}
                locked={locked || !stageAutoLuminous.objectLuminousEnabled}
                onChange={(v) => updateAutoLuminous('objectLuminousThreshold', v)}
              />
              <SliderRow
                label="ObjectLuminous Saturation"
                description="Preserves rich neon hue on glowing ObjectLuminous surfaces."
                value={
                  stageAutoLuminous.objectLuminousSaturation ??
                  DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.objectLuminousSaturation ??
                  1.28
                }
                defaultValue={DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG.objectLuminousSaturation ?? 1.28}
                min={0.5}
                max={2.5}
                step={0.04}
                rose
                locked={locked || !stageAutoLuminous.objectLuminousEnabled}
                onChange={(v) => updateAutoLuminous('objectLuminousSaturation', v)}
              />
            </div>
          </div>
        </div>

        {/* PC MMD WorkingFloor Planar Reflection & Proxy Suppression (15 Properties) */}
        <div className="space-y-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
          <div className="flex items-center justify-between gap-1">
            <span className="metallic-title-plate text-[10px] font-bold">
              <Sparkles className="w-3 h-3" /> PC MMD Stage Floor Reflection (15)
            </span>
            <button
              onClick={handleResetFloorReflection}
              className="min-h-[20px] px-1.5 rounded border border-white/35 bg-[#0d1016] neon-ui text-[9px] flex items-center gap-0.5 shrink-0"
              title="Reset all 15 stage floor reflection properties"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Reset Mirror
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() => updateFloorReflection('enabled', !floorReflection.enabled)}
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border ${
                floorReflection.enabled
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
              }`}
            >
              Floor Reflection: {floorReflection.enabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => updateFloorReflection('autoMatchStageFloor', !floorReflection.autoMatchStageFloor)}
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border ${
                floorReflection.autoMatchStageFloor
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
              }`}
            >
              Auto Fit Floor: {floorReflection.autoMatchStageFloor ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => updateFloorReflection('halfRateMobile', !floorReflection.halfRateMobile)}
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border ${
                floorReflection.halfRateMobile
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
              }`}
            >
              Mobile 1/2 Rate: {floorReflection.halfRateMobile ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => updateFloorReflection('hideMirrorProxyQuads', !floorReflection.hideMirrorProxyQuads)}
              className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border ${
                floorReflection.hideMirrorProxyQuads
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
              }`}
            >
              Hide Proxy Quads: {floorReflection.hideMirrorProxyQuads ? 'ON' : 'OFF'}
            </button>
          </div>

          <label className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-white/25 bg-[#0d1016] cursor-pointer">
            <span className="text-[10px] neon-ui font-semibold">Reflection Tint Color</span>
            <div className="flex items-center gap-1.5">
              <span className="text-[9.5px] neon-cyan font-mono">{floorReflection.tintColor}</span>
              <input
                type="color"
                value={floorReflection.tintColor}
                onChange={(e) => updateFloorReflection('tintColor', e.target.value)}
                className="w-5 h-4 p-0 border-0 bg-transparent cursor-pointer"
              />
            </div>
          </label>

          <div
            className={`flex flex-col gap-1.5 ${
              locked || !floorReflection.enabled ? 'pointer-events-none opacity-65' : ''
            }`}
          >
            <SliderRow
              label="Mirror Opacity"
              description="Transparency blend of real-time WorkingFloor reflection over stage floor textures."
              value={floorReflection.opacity}
              defaultValue={DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG.opacity}
              min={0.05}
              max={0.95}
              step={0.02}
              rose
              locked={locked || !floorReflection.enabled}
              onChange={(v) => updateFloorReflection('opacity', v)}
            />
            <SliderRow
              label="Fresnel Angle Falloff"
              description="Boosts reflection strength at low grazing camera angles like polished stage marble."
              value={floorReflection.fresnelPower}
              defaultValue={DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG.fresnelPower}
              min={0}
              max={4.0}
              step={0.05}
              locked={locked || !floorReflection.enabled}
              onChange={(v) => updateFloorReflection('fresnelPower', v)}
            />
            <SliderRow
              label="Distance / Height Fade"
              description="Keeps shoes crisp near the dancer while softly fading distant stage reflections."
              value={floorReflection.heightFade}
              defaultValue={DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG.heightFade}
              min={0.3}
              max={6.0}
              step={0.05}
              unit="x"
              locked={locked || !floorReflection.enabled}
              onChange={(v) => updateFloorReflection('heightFade', v)}
            />
            <SliderRow
              label="WorkingFloor Soft Blur"
              description="4-tap satin floor blur softening sharp mirror pixels on glossy stages."
              value={floorReflection.blurRadius}
              defaultValue={DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG.blurRadius}
              min={0}
              max={2.5}
              step={0.05}
              unit="px"
              locked={locked || !floorReflection.enabled}
              onChange={(v) => updateFloorReflection('blurRadius', v)}
            />
            <SliderRow
              label="Reflection Brightness"
              description="Adjusts reflected dancer & stage light luminance on the floor."
              value={floorReflection.brightness}
              defaultValue={DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG.brightness}
              min={0.3}
              max={2.0}
              step={0.05}
              unit="x"
              rose
              locked={locked || !floorReflection.enabled}
              onChange={(v) => updateFloorReflection('brightness', v)}
            />
            <SliderRow
              label="Reflection Saturation"
              description="Controls color richness of reflected outfits and stage neon lights."
              value={floorReflection.saturation}
              defaultValue={DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG.saturation}
              min={0}
              max={2.0}
              step={0.05}
              unit="x"
              locked={locked || !floorReflection.enabled}
              onChange={(v) => updateFloorReflection('saturation', v)}
            />
            <SliderRow
              label="Reflector Height Offset"
              description="Fine-tunes reflection plane height above custom stage floorboards (meters)."
              value={floorReflection.floorOffsetY}
              defaultValue={DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG.floorOffsetY}
              min={-0.25}
              max={0.25}
              step={0.002}
              unit="m"
              locked={locked || !floorReflection.enabled}
              onChange={(v) => updateFloorReflection('floorOffsetY', v)}
            />
            <SliderRow
              label="Reflection Radius"
              description="Manual coverage radius (meters) when Auto Fit Floor is OFF."
              value={floorReflection.reflectionRadius}
              defaultValue={DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG.reflectionRadius}
              min={3.0}
              max={28.0}
              step={0.5}
              unit="m"
              locked={locked || !floorReflection.enabled || floorReflection.autoMatchStageFloor}
              onChange={(v) => updateFloorReflection('reflectionRadius', v)}
            />
            <SliderRow
              label="Radial Edge Feather"
              description="Feathers outer boundary smoothly so no hard square or circular border ever shows."
              value={floorReflection.edgeFeather}
              defaultValue={DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG.edgeFeather}
              min={0.02}
              max={0.85}
              step={0.02}
              locked={locked || !floorReflection.enabled}
              onChange={(v) => updateFloorReflection('edgeFeather', v)}
            />
            <SliderRow
              label="Mobile RT Resolution"
              description="Scales off-screen mirror buffer resolution (0.45x keeps Helio G96 / mobile GPUs fast)."
              value={floorReflection.resolutionScale}
              defaultValue={DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG.resolutionScale}
              min={0.2}
              max={1.0}
              step={0.05}
              unit="x"
              locked={locked || !floorReflection.enabled}
              onChange={(v) => updateFloorReflection('resolutionScale', v)}
            />
          </div>
        </div>

        {/* Stage Props, Ceiling Screens & Billboards (15 Adjustable Properties) */}
        {importedStageName && (
          <div className="space-y-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
            <div className="flex items-center justify-between gap-1">
              <span className="metallic-title-plate text-[10px] font-bold">
                <Layers className="w-3 h-3" /> Stage Props &amp; Ceiling Billboard (14)
              </span>
              <button
                onClick={handleResetPropTransform}
                className="min-h-[20px] px-1.5 rounded border border-white/35 bg-[#0d1016] neon-ui text-[9px] flex items-center gap-0.5 shrink-0"
                title="Reset all 14 billboard & stage prop transform controls"
              >
                <RotateCcw className="w-2.5 h-2.5" /> Reset Props
              </button>
            </div>

            {importedStageProps.length > 0 ? (
              <>
                <div className="px-2 py-1 rounded bg-emerald-950/40 border border-emerald-400/30 text-[9px] text-emerald-200 leading-snug">
                  {activePropInfo?.autoRepairedCeiling
                    ? 'Auto Si=10 Applied: Companion .x prop was scaled 10x to restore PC MMD authored scale & ceiling height.'
                    : 'Author Placement Preserved: Props keep their exact original coordinates from stages.zip.'}
                </div>

                <div>
                  <label className="text-[9.5px] neon-ui/80 block mb-1">
                    Target Stage Prop ({importedStageProps.length} detected)
                  </label>
                  <select
                    value={activeStagePropId ?? importedStageProps[0]?.id ?? 'all'}
                    onChange={(e) => onSelectStageProp?.(e.target.value)}
                    className="w-full bg-[#090b0f] border border-white/35 rounded px-2 py-1 text-[10.5px] neon-cyan"
                  >
                    {importedStageProps.map((p) => (
                      <option key={p.id} value={p.id}>
                        {translateMMDName(p.name, 'stage')}
                        {p.autoRepairedCeiling ? ' [Si=10]' : ''} ({p.kind === 'companion' ? 'Part' : 'Billboard'})
                      </option>
                    ))}
                    {importedStageProps.length > 1 && (
                      <option value="all">All Discovered Props ({importedStageProps.length})</option>
                    )}
                  </select>
                  {activePropInfo && (
                    <div className="mt-1 flex items-center justify-between gap-1 text-[9px] text-white/65">
                      <span>
                        Y: {activePropInfo.originalMinY.toFixed(2)}–{activePropInfo.originalMaxY.toFixed(2)}m · Size:{' '}
                        {activePropInfo.originalMaxDim.toFixed(2)}m
                        {activePropInfo.sourceKind ? ` · .${activePropInfo.sourceKind}` : ''}
                      </span>
                      <button
                        onClick={() =>
                          onChange({
                            ...config,
                            stagePropTransform: {
                              ...stagePropTransform,
                              scale: stagePropTransform.scale >= 9.5 ? 1.0 : 10.0,
                              elevationY:
                                stagePropTransform.scale >= 9.5
                                  ? 0
                                  : Number(
                                      Math.max(
                                        -20,
                                        Math.min(50, activePropInfo.originalCenterY * 9.0)
                                      ).toFixed(1)
                                    ),
                            },
                          })
                        }
                        className="px-1.5 py-0.5 rounded border border-cyan-400/40 bg-cyan-950/40 text-cyan-200 font-semibold shrink-0"
                        title="Apply or reset PC MMD Si=10 scale & height offset"
                      >
                        {stagePropTransform.scale >= 9.5 ? 'Reset 1x' : 'Si=10 (x10)'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Prop #11: Billboard Mode + Prop #13: Double-Sided */}
                <div className="space-y-1">
                  <div className="text-[9.5px] neon-ui/80">Billboard Facing &amp; Sidedness</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ['fixed', 'Fixed Angle'],
                        ['cylinder_yaw', 'Yaw Face Cam'],
                        ['spherical', '3D Face Cam'],
                      ] as [StagePropBillboardMode, string][]
                    ).map(([modeId, label]) => (
                      <button
                        key={modeId}
                        onClick={() => updatePropTransform('billboardMode', modeId)}
                        className={`min-h-[24px] px-1 rounded text-[9px] font-semibold border ${
                          stagePropTransform.billboardMode === modeId
                            ? 'border-white bg-zinc-800/85 neon-cyan'
                            : 'border-white/20 bg-[#0d1016] neon-ui opacity-70'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => updatePropTransform('doubleSided', !stagePropTransform.doubleSided)}
                    className={`w-full min-h-[24px] px-2 rounded text-[9.5px] font-semibold border ${
                      stagePropTransform.doubleSided
                        ? 'border-white bg-zinc-800/85 neon-cyan'
                        : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
                    }`}
                  >
                    Double-Sided Billboard: {stagePropTransform.doubleSided ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Props #01-#10, #12, #14: 12 Precision Sliders */}
                <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
                  <SliderRow
                    label="Ceiling Elevation (Y)"
                    description="Lifts or lowers the billboard/prop vertically toward ceiling height."
                    value={stagePropTransform.elevationY}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.elevationY}
                    min={-20}
                    max={50}
                    step={0.1}
                    unit="m"
                    rose
                    locked={locked}
                    onChange={(v) => updatePropTransform('elevationY', v)}
                  />
                  <SliderRow
                    label="Uniform Prop Scale"
                    description="Master size multiplier (use 3x–10x for giant overhead concert screens)."
                    value={stagePropTransform.scale}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.scale}
                    min={0.1}
                    max={30.0}
                    step={0.1}
                    unit="x"
                    rose
                    locked={locked}
                    onChange={(v) => updatePropTransform('scale', v)}
                  />
                  <SliderRow
                    label="Width Scale (X)"
                    description="Stretches or narrows billboard horizontal width independently."
                    value={stagePropTransform.scaleX}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.scaleX}
                    min={0.1}
                    max={30.0}
                    step={0.1}
                    unit="x"
                    locked={locked}
                    onChange={(v) => updatePropTransform('scaleX', v)}
                  />
                  <SliderRow
                    label="Height Scale (Y)"
                    description="Stretches or compacts billboard vertical height independently."
                    value={stagePropTransform.scaleY}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.scaleY}
                    min={0.1}
                    max={30.0}
                    step={0.1}
                    unit="x"
                    locked={locked}
                    onChange={(v) => updatePropTransform('scaleY', v)}
                  />
                  <SliderRow
                    label="Depth Scale (Z)"
                    description="Adjusts Z-depth thickness of 3D stage props or screens."
                    value={stagePropTransform.scaleZ}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.scaleZ}
                    min={0.1}
                    max={30.0}
                    step={0.1}
                    unit="x"
                    locked={locked}
                    onChange={(v) => updatePropTransform('scaleZ', v)}
                  />
                  <SliderRow
                    label="Lateral Offset (X)"
                    description="Shifts prop left (-) or right (+) across the stage."
                    value={stagePropTransform.offsetX}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.offsetX}
                    min={-50}
                    max={50}
                    step={0.1}
                    unit="m"
                    locked={locked}
                    onChange={(v) => updatePropTransform('offsetX', v)}
                  />
                  <SliderRow
                    label="Depth Offset (Z)"
                    description="Shifts prop toward camera (+) or deeper behind the stage (-)."
                    value={stagePropTransform.offsetZ}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.offsetZ}
                    min={-50}
                    max={50}
                    step={0.1}
                    unit="m"
                    locked={locked}
                    onChange={(v) => updatePropTransform('offsetZ', v)}
                  />
                  <SliderRow
                    label="Yaw Rotation (Y)"
                    description="Turns billboard horizontally left or right (degrees)."
                    value={stagePropTransform.rotationY}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.rotationY}
                    min={-180}
                    max={180}
                    step={1}
                    unit="°"
                    locked={locked}
                    onChange={(v) => updatePropTransform('rotationY', v)}
                  />
                  <SliderRow
                    label="Pitch / Tilt (X)"
                    description="Tilts overhead ceiling screen downward toward dancers/camera."
                    value={stagePropTransform.rotationX}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.rotationX}
                    min={-90}
                    max={90}
                    step={1}
                    unit="°"
                    locked={locked}
                    onChange={(v) => updatePropTransform('rotationX', v)}
                  />
                  <SliderRow
                    label="Roll / Bank (Z)"
                    description="Tilts billboard side-to-side clockwise or counterclockwise."
                    value={stagePropTransform.rotationZ}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.rotationZ}
                    min={-180}
                    max={180}
                    step={1}
                    unit="°"
                    locked={locked}
                    onChange={(v) => updatePropTransform('rotationZ', v)}
                  />
                  <SliderRow
                    label="Screen Glow / Emissive"
                    description="Boosts self-illuminated billboard brightness so graphics pop clearly."
                    value={stagePropTransform.emissiveBoost}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.emissiveBoost}
                    min={0}
                    max={5.0}
                    step={0.05}
                    unit="x"
                    rose
                    locked={locked}
                    onChange={(v) => updatePropTransform('emissiveBoost', v)}
                  />
                  <SliderRow
                    label="Billboard Opacity"
                    description="Adjusts transparency from subtle hologram (0.05) to solid display (1.0)."
                    value={stagePropTransform.opacity}
                    defaultValue={DEFAULT_STAGE_PROP_CONFIG.opacity}
                    min={0.05}
                    max={1.0}
                    step={0.02}
                    locked={locked}
                    onChange={(v) => updatePropTransform('opacity', v)}
                  />
                </div>
              </>
            ) : (
              <div className="px-2 py-1.5 rounded bg-[#0d1016] border border-white/15 text-[9.5px] neon-ui/70 leading-snug">
                No separate companion props or ceiling billboard sub-meshes were found in this stage file. If your stage uses a separate prop file (.x/.pmx), load all files in the ZIP or use Add mode above.
              </div>
            )}
          </div>
        )}

        {/* Imported Stage Morph Sliders (Material / Bone / Vertex / Group / UV) */}
        {importedStageName && importedStageMorphs.length > 0 && (
          <div className="space-y-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
            <div className="flex items-center justify-between gap-1">
              <span className="metallic-title-plate text-[10px] font-bold">
                Stage Morphs ({importedStageMorphs.length})
              </span>
              <button
                onClick={onResetStageMorphs}
                className="min-h-[20px] px-1.5 rounded border border-white/35 bg-[#0d1016] neon-ui text-[9px] flex items-center gap-0.5 shrink-0"
              >
                <RotateCcw className="w-2.5 h-2.5" /> Reset Morphs
              </button>
            </div>

            {importedStageMorphs.length > 6 && (
              <div className="relative">
                <Search className="w-3 h-3 neon-ui absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-75" />
                <input
                  type="text"
                  value={morphSearch}
                  onChange={(e) => setMorphSearch(e.target.value)}
                  placeholder="Filter stage morphs (AL, Light, Color, UV)..."
                  className="w-full pl-6 pr-2 py-1 rounded bg-[#090b0f] border border-white/30 text-[10px] neon-ui placeholder-zinc-400/70 focus:outline-none focus:border-white"
                />
              </div>
            )}

            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {filteredStageMorphs.map((m) => (
                <div key={m.name} className="space-y-0.5 bg-[#0d1016]/80 p-1.5 rounded border border-white/15">
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="font-semibold neon-cyan truncate">{m.name}</span>
                    <span className="flex items-center gap-1 shrink-0">
                      <span className="text-[8.5px] px-1 rounded border border-white/25 neon-ui/80">
                        {m.typeLabel}
                      </span>
                      <span className="font-mono-tabular neon-pink w-9 text-right">
                        {Math.round(m.weight * 100)}%
                      </span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={Math.min(1, Math.max(0, m.weight))}
                    onChange={(e) => onStageMorphChange(m.name, parseFloat(e.target.value))}
                    aria-label={`${m.name} morph weight`}
                    className="w-full accent-cyan-400 h-1.5 cursor-pointer"
                  />
                  <div className="text-[9.5px] neon-ui/70 leading-snug">
                    Blends this stage morph effect from 0% (off) to 100% (full).
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
          </>
        )}
      </div>
    );
  }
);
