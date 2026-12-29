import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Database,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  StorageAssetCategory,
  StorageBreakdown,
  clearAllCachedAssets,
  clearAllModelSaves,
  clearCachedAssetsByKind,
  clearLocalStorageKeys,
  deleteCachedAsset,
  deleteOrphanTextureBundles,
  inspectStorageBreakdown,
  pruneOldAssetsByLimit,
} from '../../mmd/AssetCache';
import { SliderRow } from './SliderRow';

export type StorageSortMode = 'size_desc' | 'date_desc' | 'name_asc' | 'kind';
export type StorageFilterMode = 'all' | StorageAssetCategory;

export interface StorageManagerConfig {
  // Basic
  autoRefreshOnOpen: boolean;
  warnThresholdMb: number;
  criticalThresholdMb: number;
  sortBy: StorageSortMode;
  filterKind: StorageFilterMode;
  showLocalStorageKeys: boolean;
  // Advanced
  pruneTargetMb: number;
  protectActiveAssets: boolean;
  includeModelSavesInPrune: boolean;
  confirmBeforeDelete: boolean;
  binaryUnits: boolean;
  autoCleanOrphansOnScan: boolean;
  showRawKeyNames: boolean;
  compactRows: boolean;
}

const STORAGE_MGR_KEY = 'mmd_studio_storage_mgr_v1';

const DEFAULT_CONFIG: StorageManagerConfig = {
  autoRefreshOnOpen: true,
  warnThresholdMb: 250,
  criticalThresholdMb: 500,
  sortBy: 'size_desc',
  filterKind: 'all',
  showLocalStorageKeys: false,
  pruneTargetMb: 150,
  protectActiveAssets: true,
  includeModelSavesInPrune: false,
  confirmBeforeDelete: true,
  binaryUnits: true,
  autoCleanOrphansOnScan: false,
  showRawKeyNames: false,
  compactRows: true,
};

const CATEGORY_META: {
  key: StorageAssetCategory;
  label: string;
  barClass: string;
}[] = [
  { key: 'model', label: 'Models', barClass: 'bg-cyan-400' },
  { key: 'stage', label: 'Stages', barClass: 'bg-violet-400' },
  { key: 'audio', label: 'Audio', barClass: 'bg-rose-400' },
  { key: 'motion', label: 'Motions', barClass: 'bg-emerald-400' },
  { key: 'camera_motion', label: 'Camera', barClass: 'bg-amber-400' },
  { key: 'stage_vmd', label: 'Stage VMD', barClass: 'bg-sky-400' },
];

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return n < min ? min : n > max ? max : n;
}

function loadConfig(): StorageManagerConfig {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_CONFIG };
    const raw = localStorage.getItem(STORAGE_MGR_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const r = JSON.parse(raw) as Record<string, unknown>;
    const validSorts: StorageSortMode[] = ['size_desc', 'date_desc', 'name_asc', 'kind'];
    const validFilters: StorageFilterMode[] = ['all', 'model', 'stage', 'motion', 'camera_motion', 'audio', 'stage_vmd'];
    return {
      autoRefreshOnOpen: typeof r.autoRefreshOnOpen === 'boolean' ? r.autoRefreshOnOpen : DEFAULT_CONFIG.autoRefreshOnOpen,
      warnThresholdMb: Math.round(clampNum(r.warnThresholdMb, DEFAULT_CONFIG.warnThresholdMb, 50, 1024)),
      criticalThresholdMb: Math.round(clampNum(r.criticalThresholdMb, DEFAULT_CONFIG.criticalThresholdMb, 100, 2048)),
      sortBy: validSorts.includes(r.sortBy as StorageSortMode) ? (r.sortBy as StorageSortMode) : DEFAULT_CONFIG.sortBy,
      filterKind: validFilters.includes(r.filterKind as StorageFilterMode) ? (r.filterKind as StorageFilterMode) : DEFAULT_CONFIG.filterKind,
      showLocalStorageKeys: typeof r.showLocalStorageKeys === 'boolean' ? r.showLocalStorageKeys : DEFAULT_CONFIG.showLocalStorageKeys,
      pruneTargetMb: Math.round(clampNum(r.pruneTargetMb, DEFAULT_CONFIG.pruneTargetMb, 25, 1024)),
      protectActiveAssets: typeof r.protectActiveAssets === 'boolean' ? r.protectActiveAssets : DEFAULT_CONFIG.protectActiveAssets,
      includeModelSavesInPrune: typeof r.includeModelSavesInPrune === 'boolean' ? r.includeModelSavesInPrune : DEFAULT_CONFIG.includeModelSavesInPrune,
      confirmBeforeDelete: typeof r.confirmBeforeDelete === 'boolean' ? r.confirmBeforeDelete : DEFAULT_CONFIG.confirmBeforeDelete,
      binaryUnits: typeof r.binaryUnits === 'boolean' ? r.binaryUnits : DEFAULT_CONFIG.binaryUnits,
      autoCleanOrphansOnScan: typeof r.autoCleanOrphansOnScan === 'boolean' ? r.autoCleanOrphansOnScan : DEFAULT_CONFIG.autoCleanOrphansOnScan,
      showRawKeyNames: typeof r.showRawKeyNames === 'boolean' ? r.showRawKeyNames : DEFAULT_CONFIG.showRawKeyNames,
      compactRows: typeof r.compactRows === 'boolean' ? r.compactRows : DEFAULT_CONFIG.compactRows,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function saveConfig(cfg: StorageManagerConfig): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_MGR_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

function formatBytes(bytes: number, binary: boolean): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  const base = binary ? 1024 : 1000;
  const suffix = binary ? ['B', 'KiB', 'MiB', 'GiB'] : ['B', 'KB', 'MB', 'GB'];
  if (safe < base) return `${Math.round(safe)} ${suffix[0]}`;
  if (safe < base * base) return `${(safe / base).toFixed(1)} ${suffix[1]}`;
  if (safe < base * base * base) return `${(safe / (base * base)).toFixed(2)} ${suffix[2]}`;
  return `${(safe / (base * base * base)).toFixed(2)} ${suffix[3]}`;
}

export interface StorageManagerPanelProps {
  activeCacheIds: string[];
  onStorageChanged?: () => void | Promise<void>;
}

type PendingAction =
  | null
  | { type: 'delete_item'; id: string; label: string }
  | { type: 'clear_category'; kind: StorageAssetCategory; label: string }
  | { type: 'clear_all_assets' }
  | { type: 'clear_model_saves' }
  | { type: 'prune' };

export const StorageManagerPanel: React.FC<StorageManagerPanelProps> = React.memo(
  ({ activeCacheIds, onStorageChanged }) => {
    const [open, setOpen] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [config, setConfig] = useState<StorageManagerConfig>(() => loadConfig());
    const [breakdown, setBreakdown] = useState<StorageBreakdown | null>(null);
    const [busy, setBusy] = useState(false);
    const [statusMsg, setStatusMsg] = useState<string | null>(null);
    const [pendingAction, setPendingAction] = useState<PendingAction>(null);

    const activeSet = useMemo(() => new Set(activeCacheIds.filter(Boolean)), [activeCacheIds]);

    const updateConfig = useCallback((next: StorageManagerConfig) => {
      setConfig(next);
      saveConfig(next);
    }, []);

    const patch = useCallback(
      <K extends keyof StorageManagerConfig>(key: K, val: StorageManagerConfig[K]) => {
        setConfig((prev) => {
          const next = { ...prev, [key]: val };
          saveConfig(next);
          return next;
        });
      },
      []
    );

    const scan = useCallback(
      async (allowAutoClean = false) => {
        setBusy(true);
        try {
          let data = await inspectStorageBreakdown();
          if (allowAutoClean && config.autoCleanOrphansOnScan && data.orphanBundleIds.length > 0) {
            const cleaned = await deleteOrphanTextureBundles();
            if (cleaned > 0) {
              setStatusMsg(`Auto-cleaned ${cleaned} orphan texture bundle${cleaned > 1 ? 's' : ''}`);
              data = await inspectStorageBreakdown();
              await onStorageChanged?.();
            }
          }
          setBreakdown(data);
        } finally {
          setBusy(false);
        }
      },
      [config.autoCleanOrphansOnScan, onStorageChanged]
    );

    useEffect(() => {
      if (open && config.autoRefreshOnOpen && !breakdown && !busy) {
        void scan(true);
      }
    }, [open, config.autoRefreshOnOpen, breakdown, busy, scan]);

    const totalAppBytes = useMemo(() => {
      if (!breakdown) return 0;
      return (
        breakdown.totalAssetsBytes +
        breakdown.totalBundlesBytes +
        breakdown.modelSavesBytes +
        breakdown.userSettingsBytes +
        breakdown.localStorageBytes
      );
    }, [breakdown]);

    const mbUnit = config.binaryUnits ? 1024 * 1024 : 1000 * 1000;
    const totalAppMb = totalAppBytes / mbUnit;
    const healthTone =
      totalAppMb >= config.criticalThresholdMb
        ? 'text-rose-400'
        : totalAppMb >= config.warnThresholdMb
          ? 'text-amber-300'
          : 'neon-cyan';

    const filteredItems = useMemo(() => {
      if (!breakdown) return [];
      const base =
        config.filterKind === 'all'
          ? breakdown.items
          : breakdown.items.filter((it) => it.kind === config.filterKind);
      const copy = [...base];
      switch (config.sortBy) {
        case 'size_desc':
          copy.sort((a, b) => b.sizeBytes + b.bundleBytes - (a.sizeBytes + a.bundleBytes));
          break;
        case 'date_desc':
          copy.sort((a, b) => b.createdAt - a.createdAt);
          break;
        case 'name_asc':
          copy.sort((a, b) => a.name.localeCompare(b.name));
          break;
        case 'kind':
          copy.sort((a, b) => a.kind.localeCompare(b.kind) || b.sizeBytes - a.sizeBytes);
          break;
      }
      return copy;
    }, [breakdown, config.filterKind, config.sortBy]);

    const executeAction = useCallback(
      async (action: NonNullable<PendingAction>) => {
        setPendingAction(null);
        setBusy(true);
        try {
          if (action.type === 'delete_item') {
            await deleteCachedAsset(action.id);
            setStatusMsg(`Deleted ${action.label}`);
          } else if (action.type === 'clear_category') {
            const count = await clearCachedAssetsByKind(action.kind);
            setStatusMsg(`Cleared ${count} ${action.label.toLowerCase()} item${count === 1 ? '' : 's'}`);
          } else if (action.type === 'clear_all_assets') {
            await clearAllCachedAssets();
            setStatusMsg('Cleared all cached assets (settings preserved)');
          } else if (action.type === 'clear_model_saves') {
            await clearAllModelSaves();
            setStatusMsg('Cleared saved model edits');
          } else if (action.type === 'prune') {
            const protect = config.protectActiveAssets ? activeSet : new Set<string>();
            const res = await pruneOldAssetsByLimit(
              config.pruneTargetMb * mbUnit,
              protect,
              config.includeModelSavesInPrune
            );
            setStatusMsg(
              res.deletedCount > 0 || res.freedBytes > 0
                ? `Pruned ${res.deletedCount} old item${res.deletedCount === 1 ? '' : 's'} (${formatBytes(res.freedBytes, config.binaryUnits)})`
                : 'Already under target limit'
            );
          }
          await onStorageChanged?.();
          const refreshed = await inspectStorageBreakdown();
          setBreakdown(refreshed);
        } finally {
          setBusy(false);
        }
      },
      [activeSet, config.binaryUnits, config.includeModelSavesInPrune, config.protectActiveAssets, config.pruneTargetMb, mbUnit, onStorageChanged]
    );

    const requestAction = useCallback(
      (action: NonNullable<PendingAction>) => {
        if (config.confirmBeforeDelete) {
          setPendingAction(action);
        } else {
          void executeAction(action);
        }
      },
      [config.confirmBeforeDelete, executeAction]
    );

    const handleCleanOrphans = useCallback(async () => {
      setBusy(true);
      try {
        const count = await deleteOrphanTextureBundles();
        setStatusMsg(
          count > 0
            ? `Cleaned ${count} orphan bundle${count === 1 ? '' : 's'}`
            : 'No orphan bundles found'
        );
        const refreshed = await inspectStorageBreakdown();
        setBreakdown(refreshed);
        await onStorageChanged?.();
      } finally {
        setBusy(false);
      }
    }, [onStorageChanged]);

    const handleDeleteLocalKey = useCallback(
      async (key: string) => {
        clearLocalStorageKeys([key]);
        setStatusMsg(`Removed key: ${key}`);
        const refreshed = await inspectStorageBreakdown();
        setBreakdown(refreshed);
      },
      []
    );

    const quotaPct = useMemo(() => {
      if (!breakdown || !breakdown.quotaBytes || breakdown.quotaBytes <= 0) return null;
      const used = breakdown.browserUsageBytes ?? totalAppBytes;
      return Math.min(100, Math.max(0.2, (used / breakdown.quotaBytes) * 100));
    }, [breakdown, totalAppBytes]);

    return (
      <div className="rounded-lg bg-black/35 border border-white/[0.08] overflow-hidden">
        {/* Toggle Header */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="w-full px-2.5 py-2 flex items-center justify-between gap-2 hover:bg-white/[0.04] transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <HardDrive className={`w-3.5 h-3.5 shrink-0 ${breakdown ? healthTone : 'text-zinc-400'}`} />
            <span className="text-[10.5px] font-semibold text-white whitespace-nowrap">
              Storage &amp; Cache Manager
            </span>
            {breakdown && (
              <span className={`text-[9.5px] font-mono-tabular truncate ${healthTone}`}>
                {formatBytes(totalAppBytes, config.binaryUnits)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {breakdown && breakdown.orphanBundleIds.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[8.5px] font-mono-tabular">
                {breakdown.orphanBundleIds.length} orphan
              </span>
            )}
            {open ? (
              <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            )}
          </div>
        </button>

        {open && (
          <div className="px-2.5 pb-2.5 pt-1 border-t border-white/[0.07] space-y-2.5">
            {/* Top Action Row */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void scan(false)}
                  className="min-h-[24px] px-2 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[9.5px] font-semibold text-zinc-200 inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <RefreshCw className={`w-2.5 h-2.5 ${busy ? 'animate-spin' : ''}`} />
                  <span>{busy ? 'Scanning…' : 'Scan'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy || !breakdown || breakdown.orphanBundleIds.length === 0}
                  onClick={() => void handleCleanOrphans()}
                  className="min-h-[24px] px-2 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[9.5px] font-semibold inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>Clean Orphans</span>
                </button>
                <button
                  type="button"
                  disabled={busy || !breakdown}
                  onClick={() => requestAction({ type: 'prune' })}
                  className="min-h-[24px] px-2 rounded bg-cyan-500/15 hover:bg-cyan-500/25 neon-cyan text-[9.5px] font-semibold inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <span>Prune ≤{config.pruneTargetMb}M</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings((s) => !s)}
                aria-expanded={showSettings}
                title="Storage manager settings"
                className={`min-h-[24px] px-1.5 rounded inline-flex items-center gap-1 text-[9.5px] font-semibold ${
                  showSettings ? 'bg-white/[0.16] text-white' : 'bg-white/[0.05] text-zinc-400 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-2.5 h-2.5" />
              </button>
            </div>

            {statusMsg && (
              <div className="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/25 text-[9.5px] text-cyan-200 flex items-center justify-between gap-2">
                <span className="truncate">{statusMsg}</span>
                <button
                  type="button"
                  onClick={() => setStatusMsg(null)}
                  className="text-zinc-400 hover:text-white text-[9px] shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Inline Confirmation Bar (zero window.confirm) */}
            {pendingAction && (
              <div className="px-2 py-1.5 rounded bg-rose-500/15 border border-rose-500/40 flex items-center justify-between gap-2">
                <span className="text-[9.5px] text-rose-100 leading-tight">
                  {pendingAction.type === 'delete_item' && `Delete "${pendingAction.label}"?`}
                  {pendingAction.type === 'clear_category' && `Clear all cached ${pendingAction.label}?`}
                  {pendingAction.type === 'clear_all_assets' && 'Clear ALL cached assets? (Settings stay safe)'}
                  {pendingAction.type === 'clear_model_saves' && 'Clear all saved model edits?'}
                  {pendingAction.type === 'prune' &&
                    `Remove oldest${config.protectActiveAssets ? ' unused' : ''} assets until ≤${config.pruneTargetMb} ${config.binaryUnits ? 'MiB' : 'MB'}?`}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void executeAction(pendingAction)}
                    className="min-h-[22px] px-2 rounded bg-rose-500 text-white text-[9px] font-bold"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction(null)}
                    className="min-h-[22px] px-2 rounded bg-white/[0.1] text-zinc-200 text-[9px]"
                  >
                    No
                  </button>
                </div>
              </div>
            )}

            {/* Adjustable Settings (14 properties: Basic -> Advanced) */}
            {showSettings && (
              <div className="p-2 rounded bg-[#050507]/85 border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[9.5px] font-semibold text-zinc-200">
                    Manager Settings (Basic)
                  </span>
                  <button
                    type="button"
                    onClick={() => updateConfig({ ...DEFAULT_CONFIG })}
                    className="min-h-[20px] px-1.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[9px] text-zinc-300 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    Reset
                  </button>
                </div>

                <SliderRow
                  label="Warn Threshold"
                  value={config.warnThresholdMb}
                  min={50}
                  max={1024}
                  step={10}
                  unit={config.binaryUnits ? ' MiB' : ' MB'}
                  defaultValue={DEFAULT_CONFIG.warnThresholdMb}
                  onChange={(v) => patch('warnThresholdMb', Math.round(v))}
                />
                <SliderRow
                  label="Critical Threshold"
                  value={config.criticalThresholdMb}
                  min={100}
                  max={2048}
                  step={20}
                  unit={config.binaryUnits ? ' MiB' : ' MB'}
                  defaultValue={DEFAULT_CONFIG.criticalThresholdMb}
                  onChange={(v) => patch('criticalThresholdMb', Math.round(v))}
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-zinc-300">Sort Order</span>
                  <select
                    value={config.sortBy}
                    onChange={(e) => patch('sortBy', e.target.value as StorageSortMode)}
                    className="bg-zinc-900 border border-white/[0.1] rounded px-1.5 py-0.5 text-[9.5px] text-zinc-200"
                  >
                    <option value="size_desc">Largest First</option>
                    <option value="date_desc">Newest First</option>
                    <option value="name_asc">Name A–Z</option>
                    <option value="kind">By Category</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => patch('autoRefreshOnOpen', !config.autoRefreshOnOpen)}
                    className={`min-h-[22px] px-2 rounded text-[9px] font-semibold ${
                      config.autoRefreshOnOpen ? 'bg-cyan-500/20 neon-cyan' : 'bg-white/[0.04] text-zinc-400'
                    }`}
                  >
                    Auto-Scan: {config.autoRefreshOnOpen ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => patch('showLocalStorageKeys', !config.showLocalStorageKeys)}
                    className={`min-h-[22px] px-2 rounded text-[9px] font-semibold ${
                      config.showLocalStorageKeys ? 'bg-cyan-500/20 neon-cyan' : 'bg-white/[0.04] text-zinc-400'
                    }`}
                  >
                    Local Keys: {config.showLocalStorageKeys ? 'ON' : 'OFF'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="w-full min-h-[22px] px-2 rounded bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-[9px] font-semibold text-zinc-300"
                >
                  <span>Advanced Cleanup &amp; Display (8)</span>
                  {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>

                {showAdvanced && (
                  <div className="space-y-1.5 pt-1 border-t border-white/[0.07]">
                    <SliderRow
                      label="Auto-Prune Target"
                      value={config.pruneTargetMb}
                      min={25}
                      max={1024}
                      step={25}
                      unit={config.binaryUnits ? ' MiB' : ' MB'}
                      defaultValue={DEFAULT_CONFIG.pruneTargetMb}
                      onChange={(v) => patch('pruneTargetMb', Math.round(v))}
                    />
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => patch('protectActiveAssets', !config.protectActiveAssets)}
                        className={`min-h-[22px] px-1.5 rounded text-[8.8px] font-semibold ${
                          config.protectActiveAssets ? 'bg-cyan-500/20 neon-cyan' : 'bg-white/[0.04] text-zinc-400'
                        }`}
                      >
                        Protect Active: {config.protectActiveAssets ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => patch('includeModelSavesInPrune', !config.includeModelSavesInPrune)}
                        className={`min-h-[22px] px-1.5 rounded text-[8.8px] font-semibold ${
                          config.includeModelSavesInPrune ? 'bg-amber-500/20 text-amber-300' : 'bg-white/[0.04] text-zinc-400'
                        }`}
                      >
                        Prune Saves: {config.includeModelSavesInPrune ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => patch('confirmBeforeDelete', !config.confirmBeforeDelete)}
                        className={`min-h-[22px] px-1.5 rounded text-[8.8px] font-semibold ${
                          config.confirmBeforeDelete ? 'bg-cyan-500/20 neon-cyan' : 'bg-white/[0.04] text-zinc-400'
                        }`}
                      >
                        Confirm Del: {config.confirmBeforeDelete ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => patch('binaryUnits', !config.binaryUnits)}
                        className={`min-h-[22px] px-1.5 rounded text-[8.8px] font-semibold ${
                          config.binaryUnits ? 'bg-cyan-500/20 neon-cyan' : 'bg-white/[0.04] text-zinc-400'
                        }`}
                      >
                        Units: {config.binaryUnits ? 'MiB (1024)' : 'MB (1000)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => patch('autoCleanOrphansOnScan', !config.autoCleanOrphansOnScan)}
                        className={`min-h-[22px] px-1.5 rounded text-[8.8px] font-semibold ${
                          config.autoCleanOrphansOnScan ? 'bg-amber-500/20 text-amber-300' : 'bg-white/[0.04] text-zinc-400'
                        }`}
                      >
                        Auto-Orphans: {config.autoCleanOrphansOnScan ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => patch('showRawKeyNames', !config.showRawKeyNames)}
                        className={`min-h-[22px] px-1.5 rounded text-[8.8px] font-semibold ${
                          config.showRawKeyNames ? 'bg-cyan-500/20 neon-cyan' : 'bg-white/[0.04] text-zinc-400'
                        }`}
                      >
                        Raw Keys: {config.showRawKeyNames ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => patch('compactRows', !config.compactRows)}
                        className={`min-h-[22px] px-1.5 rounded text-[8.8px] font-semibold col-span-2 ${
                          config.compactRows ? 'bg-cyan-500/20 neon-cyan' : 'bg-white/[0.04] text-zinc-400'
                        }`}
                      >
                        Compact List Rows: {config.compactRows ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Summary Quota Bar */}
            {breakdown && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[9.5px]">
                  <span className="text-zinc-400 flex items-center gap-1">
                    <Database className="w-2.5 h-2.5" />
                    App Cache Total
                  </span>
                  <span className={`font-mono-tabular font-semibold ${healthTone}`}>
                    {formatBytes(totalAppBytes, config.binaryUnits)}
                    {breakdown.quotaBytes ? (
                      <span className="text-zinc-500 font-normal">
                        {' '}
                        / {formatBytes(breakdown.quotaBytes, config.binaryUnits)}
                      </span>
                    ) : null}
                  </span>
                </div>

                {/* Stacked Category Proportion Bar */}
                <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden flex">
                  {totalAppBytes > 0 &&
                    CATEGORY_META.map((cat) => {
                      const pct = (breakdown.byCategory[cat.key].bytes / totalAppBytes) * 100;
                      if (pct < 0.3) return null;
                      return (
                        <div
                          key={cat.key}
                          className={cat.barClass}
                          style={{ width: `${pct.toFixed(2)}%` }}
                          title={`${cat.label}: ${formatBytes(breakdown.byCategory[cat.key].bytes, config.binaryUnits)}`}
                        />
                      );
                    })}
                  {totalAppBytes > 0 && breakdown.orphanBundlesBytes > 0 && (
                    <div
                      className="bg-amber-500/80"
                      style={{ width: `${((breakdown.orphanBundlesBytes / totalAppBytes) * 100).toFixed(2)}%` }}
                      title={`Orphan texture bundles: ${formatBytes(breakdown.orphanBundlesBytes, config.binaryUnits)}`}
                    />
                  )}
                </div>

                {quotaPct !== null && (
                  <div className="flex items-center justify-between text-[8.5px] font-mono-tabular text-zinc-500">
                    <span>Origin Quota Used</span>
                    <span>{quotaPct.toFixed(1)}%</span>
                  </div>
                )}

                {/* Category Cards */}
                <div className="grid grid-cols-2 gap-1">
                  {CATEGORY_META.map((cat) => {
                    const info = breakdown.byCategory[cat.key];
                    const selected = config.filterKind === cat.key;
                    return (
                      <div
                        key={cat.key}
                        className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded border transition-colors ${
                          selected
                            ? 'bg-cyan-500/10 border-cyan-500/40'
                            : 'bg-white/[0.03] border-white/[0.06]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            patch('filterKind', selected ? 'all' : cat.key)
                          }
                          className="flex-1 min-w-0 text-left"
                        >
                          <div className="flex items-center gap-1">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cat.barClass}`} />
                            <span className="text-[9px] text-zinc-200 truncate">
                              {cat.label} ({info.count})
                            </span>
                          </div>
                          <div className="text-[9px] font-mono-tabular text-zinc-400 pl-2.5">
                            {formatBytes(info.bytes, config.binaryUnits)}
                          </div>
                        </button>
                        {info.count > 0 && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              requestAction({ type: 'clear_category', kind: cat.key, label: cat.label })
                            }
                            title={`Clear all cached ${cat.label}`}
                            className="p-1 rounded hover:bg-rose-500/20 text-zinc-500 hover:text-rose-300 shrink-0"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Extra Stores Summary */}
                <div className="grid grid-cols-3 gap-1 text-[8.8px] font-mono-tabular">
                  <div className="px-1.5 py-1 rounded bg-white/[0.03] border border-white/[0.05]">
                    <div className="text-zinc-500">Orphans</div>
                    <div className={breakdown.orphanBundlesBytes > 0 ? 'text-amber-300' : 'text-zinc-300'}>
                      {formatBytes(breakdown.orphanBundlesBytes, config.binaryUnits)}
                    </div>
                  </div>
                  <div className="px-1.5 py-1 rounded bg-white/[0.03] border border-white/[0.05] flex items-center justify-between gap-1">
                    <div>
                      <div className="text-zinc-500">Saves ({breakdown.modelSavesCount})</div>
                      <div className="text-zinc-300">
                        {formatBytes(breakdown.modelSavesBytes, config.binaryUnits)}
                      </div>
                    </div>
                    {breakdown.modelSavesCount > 0 && (
                      <button
                        type="button"
                        onClick={() => requestAction({ type: 'clear_model_saves' })}
                        title="Clear saved model edits"
                        className="p-0.5 text-zinc-500 hover:text-rose-300"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                  <div className="px-1.5 py-1 rounded bg-white/[0.03] border border-white/[0.05]">
                    <div className="text-zinc-500">Settings</div>
                    <div className="text-zinc-300">
                      {formatBytes(breakdown.localStorageBytes + breakdown.userSettingsBytes, config.binaryUnits)}
                    </div>
                  </div>
                </div>

                {/* Asset Items List */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-semibold text-zinc-400">
                      Cached Items ({filteredItems.length})
                      {config.filterKind !== 'all' ? ` · ${config.filterKind}` : ''}
                    </span>
                    <div className="flex items-center gap-1">
                      {config.filterKind !== 'all' && (
                        <button
                          type="button"
                          onClick={() => patch('filterKind', 'all')}
                          className="text-[8.8px] neon-cyan hover:underline"
                        >
                          Show All
                        </button>
                      )}
                      {breakdown.items.length > 0 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => requestAction({ type: 'clear_all_assets' })}
                          className="min-h-[20px] px-1.5 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[8.8px] font-semibold"
                        >
                          Clear All Assets
                        </button>
                      )}
                    </div>
                  </div>

                  {filteredItems.length === 0 ? (
                    <div className="text-[9.5px] text-zinc-500 py-1.5 text-center">
                      No cached items in this filter.
                    </div>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                      {filteredItems.map((item) => {
                        const isActive = activeSet.has(item.id);
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center justify-between gap-2 rounded bg-white/[0.03] border border-white/[0.05] px-1.5 ${
                              config.compactRows ? 'py-1' : 'py-1.5'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1">
                                <span className="text-[9.5px] text-zinc-200 truncate">{item.name}</span>
                                {isActive && (
                                  <span title="Currently loaded" className="shrink-0">
                                    <Shield className="w-2.5 h-2.5 neon-cyan" />
                                  </span>
                                )}
                              </div>
                              <div className="text-[8.5px] font-mono-tabular text-zinc-500">
                                {item.kind} · {formatBytes(item.sizeBytes + item.bundleBytes, config.binaryUnits)}
                                {item.bundleBytes > 0 ? ` (+${formatBytes(item.bundleBytes, config.binaryUnits)} tex)` : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                requestAction({ type: 'delete_item', id: item.id, label: item.name })
                              }
                              title={`Delete ${item.name}`}
                              className="p-1 rounded hover:bg-rose-500/20 text-zinc-500 hover:text-rose-300 shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* LocalStorage Keys Inspector */}
                {config.showLocalStorageKeys && (
                  <div className="space-y-1 pt-1 border-t border-white/[0.07]">
                    <div className="flex items-center justify-between text-[9px] text-zinc-400">
                      <span>localStorage Keys ({breakdown.localStorageKeys.length})</span>
                      <span className="font-mono-tabular">
                        {formatBytes(breakdown.localStorageBytes, config.binaryUnits)}
                      </span>
                    </div>
                    <div className="max-h-32 overflow-y-auto space-y-1 pr-0.5">
                      {breakdown.localStorageKeys.map((k) => (
                        <div
                          key={k.key}
                          className="flex items-center justify-between gap-2 px-1.5 py-0.5 rounded bg-white/[0.025] text-[8.8px]"
                        >
                          <div className="min-w-0 flex-1 truncate text-zinc-300">
                            {config.showRawKeyNames ? k.key : k.key.replace(/^mmd_studio_/, '')}
                            <span className="text-zinc-500 ml-1">[{k.group}]</span>
                          </div>
                          <span className="font-mono-tabular text-zinc-400 shrink-0">
                            {formatBytes(k.sizeBytes, config.binaryUnits)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteLocalKey(k.key)}
                            title={`Remove ${k.key}`}
                            className="p-0.5 text-zinc-500 hover:text-rose-300 shrink-0"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);
