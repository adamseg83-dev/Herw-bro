import React, { useMemo, useState } from 'react';
import {
  Box,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  FolderOpen,
  History,
  Layers,
  Music,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { FxSection } from './FxSection';
import { StorageManagerPanel } from './StorageManagerPanel';
import {
  AutoLoadResourcesSettings,
  BuiltinMotionPreset,
  CachedAssetEntry,
  ImportedAudioTrack,
  LastUsedResourcesSnapshot,
  ParsedVMD,
  SceneCharacterSummary,
} from '../../types';
import { translateMMDName } from '../../mmd/AutoTranslator';
import { SliderRow } from './SliderRow';
import type {
  ActiveFxSlotKey,
  ActiveStageFxStatus,
  FxTargetScope,
} from '../../mmd/MMDStageEngine';
import type { Installed as FxInstalled, Value as FxValue } from '../../mmd/fx';

export interface LoadedPackEntry {
  cacheId: string;
  name: string;
  kind?: string;
}

export interface ImportTabProps {
  cast: SceneCharacterSummary[];
  activeCharacterId: string;
  importMode: 'replace' | 'add';
  stageImportMode: 'replace' | 'add';
  loadedModelEntries: LoadedPackEntry[];
  loadedStageEntries: LoadedPackEntry[];
  activeVMD: ParsedVMD | null;
  activeCameraVMD: ParsedVMD | null;
  audioTrack: ImportedAudioTrack | null;
  audioVolume: number;
  audioOffset: number;
  lipSync: boolean;
  importStatus: string;
  cachedAssets: CachedAssetEntry[];
  importedStageName: string | null;
  autoLoadSettings: AutoLoadResourcesSettings;
  lastResourcesSnapshot: LastUsedResourcesSnapshot;
  isAutoLoadingResources: boolean;
  onAutoLoadSettingsChange: (next: AutoLoadResourcesSettings) => void;
  onResetAutoLoadSettings: () => void;
  onRestorePreviousNow: () => void;
  onImportModeChange: (mode: 'replace' | 'add') => void;
  onStageImportModeChange: (mode: 'replace' | 'add') => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onUploadCameraVMD: (files: FileList | File[]) => void;
  onUploadStageFiles: (files: FileList | File[]) => void;
  onClearStageProp: () => void;
  onSelectBuiltinVMD: (preset: BuiltinMotionPreset) => void;
  onClearVMD: () => void;
  onClearCameraVMD: () => void;
  onSelectCharacter: (id: string) => void;
  onCloneCharacter: (id: string) => void;
  onToggleCharacterVisible: (id: string, visible: boolean) => void;
  onRemoveCharacter: (id: string) => void;
  onVolumeChange: (v: number) => void;
  onAudioOffsetChange: (sec: number) => void;
  onToggleLipSync: () => void;
  studioBeatEnabled: boolean;
  onRemoveAudio: () => void;
  onToggleStudioBeat: () => void;
  onLoadCachedAsset: (entry: CachedAssetEntry) => void;
  onDeleteCachedAsset: (id: string) => void;
  onStorageChanged?: () => void | Promise<void>;
  activeFxList: ActiveStageFxStatus[];
  onApplyStageFx: (
    installed: FxInstalled,
    effectFile?: string,
    targetScope?: FxTargetScope
  ) => Promise<ActiveStageFxStatus>;
  onRemoveStageFx: (slot?: ActiveFxSlotKey) => void;
  onLiveStageFxParamChange: (
    installedId: string,
    file: string,
    name: string,
    value: FxValue | undefined
  ) => void;
}

function cleanDisplayStem(
  rawName: string,
  kind: 'model' | 'stage' | 'motion' | 'camera_motion' | 'audio'
): string {
  const withoutExt = rawName.replace(
    /\.(pmx|pmd|glb|gltf|obj|x|vmd|mp3|wav|ogg|m4a|aac|flac|webm|opus)$/i,
    ''
  );
  const translated = translateMMDName(withoutExt, kind === 'camera_motion' ? 'Motion' : kind);
  return translated || withoutExt || rawName;
}

function formatCompactSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

interface ModeSwitchProps {
  value: 'replace' | 'add';
  addLabel?: string;
  onChange: (next: 'replace' | 'add') => void;
}

const ModeSwitch: React.FC<ModeSwitchProps> = ({ value, addLabel = 'Add', onChange }) => (
  <div className="inline-flex items-center rounded-md bg-black/50 p-0.5 border border-white/[0.08] shrink-0">
    <button
      type="button"
      onClick={() => onChange('replace')}
      className={`min-h-[22px] px-2 rounded text-[9.5px] font-semibold transition-colors whitespace-nowrap ${
        value === 'replace'
          ? 'bg-white/[0.14] text-white'
          : 'text-zinc-400 hover:text-zinc-200 bg-transparent'
      }`}
    >
      Replace
    </button>
    <button
      type="button"
      onClick={() => onChange('add')}
      className={`min-h-[22px] px-2 rounded text-[9.5px] font-semibold flex items-center gap-0.5 transition-colors whitespace-nowrap ${
        value === 'add'
          ? 'bg-cyan-400/20 neon-cyan'
          : 'text-zinc-400 hover:text-zinc-200 bg-transparent'
      }`}
    >
      {addLabel === 'Add' && <Plus className="w-2.5 h-2.5" />}
      <span>{addLabel}</span>
    </button>
  </div>
);

interface AssetDropzoneProps {
  title: string;
  formats: string;
  accept: string;
  multiple?: boolean;
  icon: React.ReactNode;
  onFiles: (files: FileList | File[]) => void;
}

const AssetDropzone: React.FC<AssetDropzoneProps> = ({
  title,
  formats,
  accept,
  multiple = true,
  icon,
  onFiles,
}) => {
  const [dragging, setDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragging) setDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      onFiles(e.dataTransfer.files);
    }
  };

  return (
    <label
      onDragOver={handleDragOver}
      onDragEnter={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`group flex items-center gap-2.5 rounded-lg border border-dashed px-3 py-2.5 cursor-pointer transition-colors ${
        dragging
          ? 'border-cyan-300 bg-cyan-400/[0.12]'
          : 'border-white/[0.18] bg-white/[0.025] hover:border-cyan-400/55 hover:bg-white/[0.045]'
      }`}
    >
      <div
        className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 transition-colors ${
          dragging ? 'bg-cyan-400/20 neon-cyan' : 'bg-white/[0.06] text-zinc-300 group-hover:neon-cyan'
        }`}
      >
        {dragging ? <Upload className="w-4 h-4" /> : icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold text-white truncate">{title}</div>
        <div className="text-[9.5px] text-zinc-400 font-mono-tabular truncate">{formats}</div>
      </div>
      <span className="min-h-[24px] px-2.5 rounded-md bg-white/[0.08] group-hover:bg-cyan-400/20 text-[9.5px] font-semibold text-zinc-100 group-hover:neon-cyan inline-flex items-center gap-1 shrink-0 transition-colors">
        <FolderOpen className="w-3 h-3" />
        <span>Browse</span>
      </span>
      <input
        type="file"
        multiple={multiple}
        accept={accept}
        onChange={(e) => {
          if (e.target.files?.length) onFiles(e.target.files);
          e.target.value = '';
        }}
        className="sr-only"
      />
    </label>
  );
};

interface ActiveSlotRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  actionLabel: string;
  onAction: () => void;
  tone?: 'cyan' | 'neutral';
}

const ActiveSlotRow: React.FC<ActiveSlotRowProps> = ({
  icon,
  label,
  value,
  actionLabel,
  onAction,
  tone = 'cyan',
}) => (
  <div
    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 ${
      tone === 'cyan' ? 'bg-cyan-400/[0.08] border border-cyan-400/25' : 'bg-white/[0.04]'
    }`}
  >
    <span className="neon-cyan shrink-0">{icon}</span>
    <div className="min-w-0 flex-1">
      <div className="text-[8.5px] uppercase tracking-wider text-zinc-400 leading-none mb-0.5">
        {label}
      </div>
      <div className="text-[10.5px] font-medium text-white truncate leading-tight">{value}</div>
    </div>
    <button
      type="button"
      onClick={onAction}
      aria-label={`${actionLabel} ${label}`}
      className="min-h-[24px] px-2 rounded text-[9.5px] font-semibold text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-1 shrink-0 transition-colors bg-transparent"
    >
      <X className="w-3 h-3" />
      <span>{actionLabel}</span>
    </button>
  </div>
);

interface SectionLabelProps {
  title: string;
  count?: number;
  right?: React.ReactNode;
}

const SectionLabel: React.FC<SectionLabelProps> = ({ title, count, right }) => (
  <div className="flex items-center justify-between gap-2 px-0.5">
    <div className="flex items-center gap-1.5 min-w-0">
      <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-zinc-400 truncate">
        {title}
      </span>
      {typeof count === 'number' && count > 0 && (
        <span className="text-[9.5px] font-mono-tabular text-zinc-500">{count}</span>
      )}
    </div>
    {right}
  </div>
);

interface HistoryListProps {
  title: string;
  kind: 'model' | 'stage' | 'motion' | 'camera_motion' | 'audio';
  items: CachedAssetEntry[];
  onLoad: (entry: CachedAssetEntry) => void;
  onDelete: (id: string) => void;
}

const HistoryList: React.FC<HistoryListProps> = ({ title, kind, items, onLoad, onDelete }) => {
  if (items.length === 0) return null;
  return (
    <div className="pt-2.5 border-t border-white/[0.08] space-y-1">
      <SectionLabel title={title} count={items.length} />
      <div className="flex flex-col divide-y divide-white/[0.05]">
        {items.map((item) => {
          const sizeTag = formatCompactSize(item.sizeBytes);
          return (
            <div
              key={item.id}
              className="group flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-white/[0.05] transition-colors"
            >
              <button
                type="button"
                onClick={() => onLoad(item)}
                className="flex-1 min-w-0 text-left bg-transparent py-1 flex items-center justify-between gap-2"
              >
                <span className="text-[10.5px] font-medium text-zinc-200 group-hover:text-white truncate">
                  {cleanDisplayStem(item.name, kind)}
                </span>
                {sizeTag && (
                  <span className="text-[9px] text-zinc-500 font-mono-tabular shrink-0">
                    {sizeTag}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                title={`Delete ${item.name}`}
                aria-label={`Delete ${item.name}`}
                className="w-6 h-6 rounded flex items-center justify-center text-zinc-500 hover:text-rose-400 hover:bg-white/[0.06] shrink-0 bg-transparent transition-colors"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ImportTab: React.FC<ImportTabProps> = React.memo((props) => {
  const {
    cast,
    activeCharacterId,
    importMode,
    stageImportMode,
    loadedModelEntries,
    loadedStageEntries,
    activeVMD,
    activeCameraVMD,
    audioTrack,
    audioVolume,
    audioOffset,
    lipSync,
    importStatus,
    cachedAssets,
    importedStageName,
    autoLoadSettings,
    lastResourcesSnapshot,
    isAutoLoadingResources,
    onAutoLoadSettingsChange,
    onResetAutoLoadSettings,
    onRestorePreviousNow,
    onImportModeChange,
    onStageImportModeChange,
    onUploadFiles,
    onUploadCameraVMD,
    onUploadStageFiles,
    onClearStageProp,
    onSelectBuiltinVMD,
    onClearVMD,
    onClearCameraVMD,
    onSelectCharacter,
    onCloneCharacter,
    onToggleCharacterVisible,
    onRemoveCharacter,
    onVolumeChange,
    onAudioOffsetChange,
    onToggleLipSync,
    studioBeatEnabled,
    onRemoveAudio,
    onToggleStudioBeat,
    onLoadCachedAsset,
    onDeleteCachedAsset,
    onStorageChanged,
    activeFxList,
    onApplyStageFx,
    onRemoveStageFx,
    onLiveStageFxParamChange,
  } = props;

  const [autoOpen, setAutoOpen] = useState(false);

  const patchAuto = <K extends keyof AutoLoadResourcesSettings>(
    key: K,
    value: AutoLoadResourcesSettings[K]
  ) => {
    onAutoLoadSettingsChange({
      ...autoLoadSettings,
      [key]: value,
    });
  };

  const savedResourceCount =
    lastResourcesSnapshot.modelCacheIds.length +
    (lastResourcesSnapshot.danceVmdCacheId ? 1 : 0) +
    (lastResourcesSnapshot.cameraVmdCacheId ? 1 : 0) +
    (lastResourcesSnapshot.audioCacheId ? 1 : 0) +
    (lastResourcesSnapshot.stagePropCacheId ? 1 : 0) +
    (lastResourcesSnapshot.stageVmdCacheId ? 1 : 0);

  const modelHistory = useMemo(
    () => cachedAssets.filter((item) => item.kind === 'model'),
    [cachedAssets]
  );
  const stageHistory = useMemo(
    () => cachedAssets.filter((item) => item.kind === 'stage'),
    [cachedAssets]
  );
  const danceMotionHistory = useMemo(
    () => cachedAssets.filter((item) => item.kind === 'motion'),
    [cachedAssets]
  );
  const cameraMotionHistory = useMemo(
    () => cachedAssets.filter((item) => item.kind === 'camera_motion'),
    [cachedAssets]
  );
  const audioHistory = useMemo(
    () => cachedAssets.filter((item) => item.kind === 'audio'),
    [cachedAssets]
  );

  const triggerCachedLoad = (
    entry: { cacheId: string; name: string },
    kind: CachedAssetEntry['kind']
  ) => {
    const matched = cachedAssets.find((c) => c.id === entry.cacheId);
    if (matched) {
      onLoadCachedAsset(matched);
      return;
    }
    onLoadCachedAsset({
      id: entry.cacheId,
      name: entry.name,
      kind,
      sizeBytes: 0,
      createdAt: Date.now(),
    });
  };

  const savedSummaryParts = useMemo(() => {
    const parts: string[] = [];
    if (lastResourcesSnapshot.modelCacheIds.length > 0) {
      parts.push(`${lastResourcesSnapshot.modelCacheIds.length} model`);
    }
    if (lastResourcesSnapshot.stagePropCacheId) parts.push('stage');
    if (lastResourcesSnapshot.danceVmdCacheId) parts.push('dance');
    if (lastResourcesSnapshot.cameraVmdCacheId) parts.push('camera');
    if (lastResourcesSnapshot.audioCacheId) parts.push('audio');
    return parts;
  }, [lastResourcesSnapshot]);

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Session Bar */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
        <div className="min-w-0 flex items-center gap-2">
          <span className="text-[11px] font-semibold text-white whitespace-nowrap">
            Asset Pipeline
          </span>
          <span className="text-[9.5px] font-mono-tabular text-zinc-500 truncate">
            {cast.length} cast · {cachedAssets.length} cached
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={isAutoLoadingResources || savedResourceCount === 0}
            onClick={onRestorePreviousNow}
            title={
              savedResourceCount > 0
                ? `Restore ${savedResourceCount} saved assets`
                : 'No previous session saved'
            }
            className={`min-h-[26px] px-2 rounded-md text-[9.5px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap ${
              savedResourceCount === 0 || isAutoLoadingResources
                ? 'bg-white/[0.04] text-zinc-500 cursor-not-allowed'
                : 'bg-cyan-400/[0.14] hover:bg-cyan-400/[0.22] neon-cyan'
            }`}
          >
            <History className="w-3 h-3 shrink-0" />
            <span>
              {isAutoLoadingResources
                ? 'Restoring...'
                : savedResourceCount > 0
                  ? `Restore (${savedResourceCount})`
                  : 'Restore'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAutoOpen((o) => !o)}
            aria-expanded={autoOpen}
            title="Toggle auto-load session settings"
            className={`min-h-[26px] px-2 rounded-md text-[9.5px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap ${
              autoOpen
                ? 'bg-white/[0.14] text-white'
                : autoLoadSettings.enabled
                  ? 'bg-white/[0.06] text-zinc-200 hover:bg-white/[0.1]'
                  : 'bg-white/[0.03] text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3 shrink-0" />
            <span>Auto</span>
            {autoOpen ? (
              <ChevronUp className="w-2.5 h-2.5 shrink-0" />
            ) : (
              <ChevronDown className="w-2.5 h-2.5 shrink-0" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Storage & Cache Manager (14 controls + exact IndexedDB/localStorage breakdown) */}
      <StorageManagerPanel
        activeCacheIds={[
          ...lastResourcesSnapshot.modelCacheIds,
          lastResourcesSnapshot.danceVmdCacheId || '',
          lastResourcesSnapshot.cameraVmdCacheId || '',
          lastResourcesSnapshot.audioCacheId || '',
          lastResourcesSnapshot.stagePropCacheId || '',
          lastResourcesSnapshot.stageVmdCacheId || '',
        ].filter(Boolean)}
        onStorageChanged={onStorageChanged}
      />

      {/* Collapsible Auto-Load Settings (14 controls) */}
      {autoOpen && (
        <div className="space-y-3 pb-3 border-b border-white/[0.12]">
          <div className="space-y-2">
            <SectionLabel
              title="Session Auto-Load"
              right={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => patchAuto('enabled', !autoLoadSettings.enabled)}
                    className={`min-h-[22px] px-2 rounded text-[9.5px] font-semibold transition-colors ${
                      autoLoadSettings.enabled
                        ? 'bg-cyan-400/20 neon-cyan'
                        : 'bg-white/[0.05] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {autoLoadSettings.enabled ? 'Auto On' : 'Auto Off'}
                  </button>
                  <button
                    type="button"
                    onClick={onResetAutoLoadSettings}
                    title="Reset auto-load settings"
                    aria-label="Reset auto-load settings"
                    className="min-h-[22px] px-1.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 inline-flex items-center gap-1 text-[9.5px] font-medium transition-colors"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Reset</span>
                  </button>
                </div>
              }
            />

            {savedSummaryParts.length > 0 && (
              <div className="text-[9.5px] text-zinc-400 font-mono-tabular px-0.5">
                Saved: {savedSummaryParts.join(' · ')}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-medium text-zinc-200">Model Restore Mode</span>
              <ModeSwitch
                value={autoLoadSettings.modelLoadMode}
                addLabel="Auto-Add"
                onChange={(mode) => patchAuto('modelLoadMode', mode)}
              />
            </div>

            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['autoLoadModels', 'Models'],
                  ['autoLoadDanceVmd', 'Dance VMD'],
                  ['autoLoadCameraVmd', 'Camera VMD'],
                  ['autoLoadAudio', 'Audio'],
                  ['autoLoadStageProp', '3D Stage'],
                  ['autoLoadStageVmd', 'Stage VMD'],
                  ['autoPlayOnRestore', 'Auto-Play'],
                  ['applySavedPoseOnRestore', 'Saved Pose'],
                  ['fastParallelLoad', 'Parallel Decode'],
                ] as const
              ).map(([key, label]) => {
                const active = Boolean(autoLoadSettings[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => patchAuto(key, !active)}
                    className={`min-h-[28px] px-2 rounded-md text-[10px] font-medium flex items-center justify-between gap-1.5 transition-colors ${
                      active
                        ? 'bg-cyan-400/[0.11] text-white border border-cyan-400/25'
                        : 'bg-white/[0.03] text-zinc-400 border border-transparent hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    <span
                      className={`text-[8.5px] font-mono-tabular shrink-0 ${
                        active ? 'neon-cyan' : 'text-zinc-600'
                      }`}
                    >
                      {active ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
            <SectionLabel title="Startup Limits" />
            <SliderRow
              label="Max Auto Models"
              description="Maximum number of previous character models restored on startup to keep memory safe."
              value={autoLoadSettings.maxAutoModels}
              defaultValue={2}
              min={1}
              max={4}
              step={1}
              onChange={(v) => patchAuto('maxAutoModels', Math.round(v))}
            />
            <SliderRow
              label="Startup Delay"
              description="Short pause before loading saved files so the interface opens smoothly first."
              value={autoLoadSettings.startupDelayMs}
              defaultValue={150}
              min={0}
              max={2000}
              step={50}
              unit="ms"
              onChange={(v) => patchAuto('startupDelayMs', Math.round(v))}
            />
            <SliderRow
              label="Max Asset Size Cap"
              description="Skips saved files larger than this limit on startup to prevent crashes."
              value={autoLoadSettings.maxAssetSizeMb}
              defaultValue={120}
              min={10}
              max={300}
              step={10}
              unit="MB"
              rose
              onChange={(v) => patchAuto('maxAssetSizeMb', Math.round(v))}
            />
          </div>
        </div>
      )}

      {/* Single Vertical Import List */}
      <div className="flex flex-col gap-3.5">
        {/* 1. CHARACTER MODELS */}
        <section className="space-y-2">
          <SectionLabel
            title="Character Models"
            count={cast.length}
            right={<ModeSwitch value={importMode} onChange={onImportModeChange} />}
          />

          <AssetDropzone
            title={importMode === 'add' ? 'Add Character Model' : 'Import Character Model'}
            formats=".pmx · .pmd · .zip · textures"
            accept=".pmx,.pmd,.zip,.png,.jpg,.jpeg,.webp,.bmp,.tga"
            icon={<Box className="w-4 h-4" />}
            onFiles={onUploadFiles}
          />

          {cast.length > 0 && (
            <div className="pt-2 border-t border-white/[0.06] space-y-1">
              <SectionLabel title="Scene Outliner" count={cast.length} />
              <div className="flex flex-col gap-1">
                {cast.map((c, idx) => {
                  const isSelected = c.id === activeCharacterId;
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors ${
                        isSelected
                          ? 'bg-cyan-400/[0.11] border border-cyan-400/35'
                          : 'bg-white/[0.03] border border-transparent hover:bg-white/[0.06]'
                      }`}
                    >
                      <span
                        className={`text-[9.5px] font-mono-tabular shrink-0 w-4 ${
                          isSelected ? 'neon-cyan' : 'text-zinc-500'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectCharacter(c.id)}
                        className={`text-[11px] font-medium truncate text-left flex-1 min-w-0 py-0.5 bg-transparent ${
                          isSelected ? 'text-white' : 'text-zinc-200'
                        } ${c.visible ? '' : 'opacity-45 line-through'}`}
                      >
                        {c.name}
                      </button>
                      <div className="flex items-center shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleCharacterVisible(c.id, !c.visible)}
                          title={c.visible ? `Hide ${c.name}` : `Show ${c.name}`}
                          aria-label={c.visible ? `Hide ${c.name}` : `Show ${c.name}`}
                          className={`w-7 h-7 rounded flex items-center justify-center bg-transparent hover:bg-white/[0.08] transition-colors ${
                            c.visible ? 'neon-cyan' : 'text-zinc-500'
                          }`}
                        >
                          {c.visible ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onCloneCharacter(c.id)}
                          title={`Clone ${c.name}`}
                          aria-label={`Clone ${c.name}`}
                          className="w-7 h-7 rounded flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.08] bg-transparent transition-colors"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        {cast.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onRemoveCharacter(c.id)}
                            title={`Remove ${c.name}`}
                            aria-label={`Remove ${c.name}`}
                            className="w-7 h-7 rounded flex items-center justify-center text-zinc-500 hover:text-rose-400 hover:bg-white/[0.08] bg-transparent transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {loadedModelEntries.length > 0 && (
            <div className="pt-2 border-t border-white/[0.06] space-y-1">
              <SectionLabel title="Pack Variants" count={loadedModelEntries.length} />
              <div className="flex flex-col divide-y divide-white/[0.05]">
                {loadedModelEntries.map((entry) => {
                  const label = cleanDisplayStem(entry.name, 'model');
                  const isOnStage = cast.some((c) => c.cacheId === entry.cacheId);
                  return (
                    <button
                      key={`pack-mod-${entry.cacheId}`}
                      type="button"
                      onClick={() => triggerCachedLoad(entry, 'model')}
                      className="w-full px-1.5 py-1.5 rounded hover:bg-white/[0.05] text-left flex items-center justify-between gap-2 bg-transparent transition-colors"
                    >
                      <span
                        className={`text-[10.5px] font-medium truncate ${
                          isOnStage ? 'neon-cyan' : 'text-zinc-200'
                        }`}
                      >
                        {label}
                      </span>
                      <span
                        className={`text-[9px] font-semibold shrink-0 inline-flex items-center gap-0.5 ${
                          isOnStage ? 'neon-cyan' : 'text-zinc-400'
                        }`}
                      >
                        {isOnStage ? (
                          <>
                            <Check className="w-2.5 h-2.5" />
                            <span>Active</span>
                          </>
                        ) : importMode === 'add' ? (
                          '+ Add'
                        ) : (
                          'Load'
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <HistoryList
            title="Recent Models"
            kind="model"
            items={modelHistory}
            onLoad={onLoadCachedAsset}
            onDelete={onDeleteCachedAsset}
          />
        </section>

        {/* 2. DANCE MOTION */}
        <section className="pt-3.5 border-t border-white/[0.10] space-y-2">
          <SectionLabel title="Dance Motion" />

          {activeVMD && (
            <ActiveSlotRow
              icon={<Video className="w-3.5 h-3.5" />}
              label="Active Track"
              value={translateMMDName(activeVMD.name, 'Motion')}
              actionLabel="Stop"
              onAction={onClearVMD}
            />
          )}

          <AssetDropzone
            title="Import Dance Motion"
            formats=".vmd · .zip"
            accept=".vmd,.zip"
            icon={<Video className="w-4 h-4" />}
            onFiles={onUploadFiles}
          />

          <button
            type="button"
            onClick={() => onSelectBuiltinVMD('model_walk')}
            className={`w-full min-h-[32px] px-2.5 rounded-md flex items-center justify-between gap-2 text-[10.5px] font-medium transition-colors ${
              activeVMD?.id === 'builtin_model_walk'
                ? 'bg-cyan-400/[0.14] border border-cyan-400/40 neon-cyan'
                : 'bg-white/[0.035] border border-white/[0.08] text-zinc-200 hover:bg-white/[0.07]'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              {activeVMD?.id === 'builtin_model_walk' ? (
                <Square className="w-3 h-3 fill-current shrink-0" />
              ) : (
                <Play className="w-3 h-3 shrink-0" />
              )}
              <span className="truncate">Model Walk Loop</span>
            </span>
            <span className="text-[9px] text-zinc-400 shrink-0">Built-In</span>
          </button>

          <HistoryList
            title="Recent Dance Tracks"
            kind="motion"
            items={danceMotionHistory}
            onLoad={onLoadCachedAsset}
            onDelete={onDeleteCachedAsset}
          />
        </section>

        {/* 3. CAMERA MOTION */}
        <section className="pt-3.5 border-t border-white/[0.10] space-y-2">
          <SectionLabel title="Camera Motion" />

          {activeCameraVMD && (
            <ActiveSlotRow
              icon={<Camera className="w-3.5 h-3.5" />}
              label="Active Camera"
              value={translateMMDName(activeCameraVMD.name, 'Motion')}
              actionLabel="Clear"
              onAction={onClearCameraVMD}
            />
          )}

          <AssetDropzone
            title="Import Camera Motion"
            formats=".vmd · .zip"
            accept=".vmd,.zip"
            icon={<Camera className="w-4 h-4" />}
            onFiles={onUploadCameraVMD}
          />

          <HistoryList
            title="Recent Camera Tracks"
            kind="camera_motion"
            items={cameraMotionHistory}
            onLoad={onLoadCachedAsset}
            onDelete={onDeleteCachedAsset}
          />
        </section>

        {/* 4. AUDIO & LIP-SYNC */}
        <section className="pt-3.5 border-t border-white/[0.10] space-y-2">
          <SectionLabel
            title="Audio & Lip-Sync"
            right={
              <div className="flex items-center gap-1">
                {!audioTrack && (
                  <button
                    type="button"
                    onClick={onToggleStudioBeat}
                    className={`min-h-[22px] px-2 rounded text-[9.5px] font-semibold transition-colors ${
                      studioBeatEnabled
                        ? 'bg-cyan-400/20 neon-cyan'
                        : 'bg-white/[0.05] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {studioBeatEnabled ? 'Beat On' : 'Beat Off'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onToggleLipSync}
                  className={`min-h-[22px] px-2 rounded text-[9.5px] font-semibold transition-colors ${
                    lipSync
                      ? 'bg-cyan-400/20 neon-cyan'
                      : 'bg-white/[0.05] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  LipSync {lipSync ? 'On' : 'Off'}
                </button>
              </div>
            }
          />

          {audioTrack && (
            <ActiveSlotRow
              icon={<Music className="w-3.5 h-3.5" />}
              label="Loaded Track"
              value={audioTrack.name}
              actionLabel="Remove"
              onAction={onRemoveAudio}
            />
          )}

          {!audioTrack && studioBeatEnabled && (
            <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5 bg-white/[0.04]">
              <Music className="w-3.5 h-3.5 neon-cyan shrink-0" />
              <span className="text-[10.5px] text-zinc-200 font-medium truncate">
                Studio Beat generator active
              </span>
            </div>
          )}

          <AssetDropzone
            title="Import Music Track"
            formats=".mp3 · .wav · .ogg · .m4a · .flac"
            accept=".mp3,.wav,.ogg,.m4a,.aac,.flac,.webm,.opus"
            multiple={false}
            icon={<Music className="w-4 h-4" />}
            onFiles={onUploadFiles}
          />

          <div className="pt-2 space-y-2.5">
            <SliderRow
              label="Audio Volume"
              description="Sets music loudness during playback."
              value={Math.round(audioVolume * 100)}
              defaultValue={85}
              min={0}
              max={100}
              step={5}
              unit="%"
              onChange={(pct) => onVolumeChange(Number((pct / 100).toFixed(2)))}
            />
            <SliderRow
              label="Audio Sync Offset"
              description="Shifts audio earlier or later so dance steps match the beat."
              value={audioOffset}
              defaultValue={0}
              min={-0.5}
              max={0.5}
              step={0.05}
              unit="s"
              rose
              onChange={onAudioOffsetChange}
            />
          </div>

          <HistoryList
            title="Recent Audio"
            kind="audio"
            items={audioHistory}
            onLoad={onLoadCachedAsset}
            onDelete={onDeleteCachedAsset}
          />
        </section>

        {/* 5. STAGES */}
        <section className="pt-3.5 border-t border-white/[0.10] space-y-2">
          <SectionLabel
            title="Stages"
            right={<ModeSwitch value={stageImportMode} onChange={onStageImportModeChange} />}
          />

          {importedStageName && (
            <ActiveSlotRow
              icon={<Layers className="w-3.5 h-3.5" />}
              label="Loaded Stage"
              value={importedStageName}
              actionLabel="Clear"
              onAction={onClearStageProp}
            />
          )}

          <AssetDropzone
            title={stageImportMode === 'add' ? 'Add Stage Prop / Map' : 'Import Stage / Map'}
            formats=".pmx · .x · .glb · .gltf · .obj · .zip"
            accept=".glb,.gltf,.obj,.pmx,.pmd,.x,.zip,.png,.jpg,.jpeg,.webp,.bmp,.tga,.spa,.sph"
            icon={<Layers className="w-4 h-4" />}
            onFiles={onUploadStageFiles}
          />

          {loadedStageEntries.length > 0 && (
            <div className="pt-2 border-t border-white/[0.06] space-y-1">
              <SectionLabel title="Pack Stage Files" count={loadedStageEntries.length} />
              <div className="flex flex-col divide-y divide-white/[0.05]">
                {loadedStageEntries.map((entry) => (
                  <button
                    key={`pack-stage-${entry.cacheId}`}
                    type="button"
                    onClick={() => triggerCachedLoad(entry, 'stage')}
                    className="w-full px-1.5 py-1.5 rounded hover:bg-white/[0.05] text-left flex items-center justify-between gap-2 bg-transparent transition-colors"
                  >
                    <span className="text-[10.5px] font-medium text-zinc-200 truncate">
                      {cleanDisplayStem(entry.name, 'stage')}
                    </span>
                    <span className="text-[9px] neon-cyan font-semibold shrink-0 uppercase">
                      {stageImportMode === 'add' ? '+ Add' : entry.kind || 'Load'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <HistoryList
            title="Recent Stages"
            kind="stage"
            items={stageHistory}
            onLoad={onLoadCachedAsset}
            onDelete={onDeleteCachedAsset}
          />
        </section>

        {/* 6. MME FX (.zip / .mmdfx) */}
        <FxSection
          activeFxList={activeFxList}
          onApplyStageFx={onApplyStageFx}
          onRemoveStageFx={onRemoveStageFx}
          onLiveStageFxParamChange={onLiveStageFxParamChange}
        />
      </div>

      {importStatus && (
        <div
          role="status"
          aria-live="polite"
          className="text-[10px] text-zinc-200 bg-white/[0.04] border-t border-cyan-400/35 rounded-b-md px-2.5 py-1.5 break-words leading-snug"
        >
          {importStatus}
        </div>
      )}
    </div>
  );
});

