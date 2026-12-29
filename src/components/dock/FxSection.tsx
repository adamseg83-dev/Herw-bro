import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  FolderOpen,
  Play,
  Square,
} from 'lucide-react';
import {
  convertPackage,
  exportPack,
  FxPack,
  importEffectZip,
  importPack,
  install,
  listInstalled,
  report,
  saveParams,
  uninstall,
  type Host,
  type Installed,
  type Pack,
  type ParamInfo,
  type Switch,
  type Value,
} from '../../mmd/fx';
import type {
  ActiveFxSlotKey,
  ActiveStageFxStatus,
  FxTargetScope,
} from '../../mmd/MMDStageEngine';
import {
  analyzeAllFxEffects,
  pickDefaultMainEffect,
  type FxEffectAnalysis,
} from '../../mmd/fxInspector';
import { SliderRow } from './SliderRow';

const FX_TARGET_OPTIONS: { value: FxTargetScope; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'floor', label: 'Floor' },
  { value: 'stage', label: 'Stage' },
  { value: 'model', label: 'Model' },
  { value: 'both', label: 'Semua' },
];

function formatAnalysisSummary(analyses: Record<string, FxEffectAnalysis>, mainFiles: string[]): string {
  const list = mainFiles.length ? mainFiles : Object.keys(analyses);
  const lines: string[] = [];
  for (const file of list) {
    const a = analyses[file];
    if (!a) continue;
    const tag = a.isSubShader ? '[sub]' : `[${a.label}]`;
    const refl = a.hasFloorReflection ? ' · Auto-off pantulan lantai app' : '';
    lines.push(`${file} -> ${tag} (${a.reason})${refl}`);
  }
  return lines.length ? `\nAnalisis sasaran:\n${lines.join('\n')}` : '';
}

function rgbArrayToHex(val: Value): string {
  const arr = Array.isArray(val) ? val : [Number(val), Number(val), Number(val)];
  const toByte = (n: number) =>
    Math.max(0, Math.min(255, Math.round((Number.isFinite(n) ? n : 0) * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(arr[0] ?? 1)}${toByte(arr[1] ?? 1)}${toByte(arr[2] ?? 1)}`;
}

function hexToRgbArray(hex: string, prev: Value): number[] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  const base = Array.isArray(prev) ? prev : [1, 1, 1];
  if (!m) return [...base];
  const r = Number((parseInt(m[1], 16) / 255).toFixed(4));
  const g = Number((parseInt(m[2], 16) / 255).toFixed(4));
  const b = Number((parseInt(m[3], 16) / 255).toFixed(4));
  return base.length >= 4 ? [r, g, b, Number(base[3] ?? 1)] : [r, g, b];
}

function deriveSliderRange(p: ParamInfo): { min: number; max: number; step: number; isInt: boolean } {
  const isInt = /^int/i.test(p.type);
  const defNum = Array.isArray(p.def) ? Number(p.def[0] ?? 0) : Number(p.def ?? 0);
  const hasMin = typeof p.min === 'number' && Number.isFinite(p.min);
  const hasMax = typeof p.max === 'number' && Number.isFinite(p.max);

  let min = hasMin ? (p.min as number) : defNum < 0 ? Math.floor(defNum * 2 - 1) : 0;
  let max = hasMax
    ? (p.max as number)
    : defNum <= 0
      ? isInt
        ? 10
        : 2
      : defNum <= 1
        ? 1
        : defNum <= 10
          ? 10
          : Math.ceil(defNum * 2);

  if (max <= min) {
    max = min + (isInt ? 10 : 1);
  }
  const span = max - min;
  const step = isInt
    ? 1
    : span <= 0.1
      ? 0.001
      : span <= 2
        ? 0.01
        : span <= 20
          ? 0.05
          : span <= 200
            ? 0.5
            : 1;
  return { min, max, step, isInt };
}

function deriveComponentRange(defNum: number): { min: number; max: number; step: number } {
  const abs = Math.abs(defNum);
  const min = defNum < 0 ? -Math.max(2, Math.ceil(abs * 2)) : -1;
  const max = Math.max(2, Math.ceil(abs * 2));
  return { min, max, step: max <= 4 ? 0.01 : 0.05 };
}

function valuesEqual(a: Value, b: Value): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => Math.abs(Number(v) - Number(b[i])) < 1e-4);
  }
  if (typeof a === 'boolean' || typeof b === 'boolean') return Boolean(a) === Boolean(b);
  return Math.abs(Number(a) - Number(b)) < 1e-4;
}

export interface FxSectionProps {
  activeFxList?: ActiveStageFxStatus[];
  onApplyStageFx?: (
    installed: Installed,
    effectFile?: string,
    targetScope?: FxTargetScope
  ) => Promise<ActiveStageFxStatus>;
  onRemoveStageFx?: (slot?: ActiveFxSlotKey) => void;
  onLiveStageFxParamChange?: (
    installedId: string,
    file: string,
    name: string,
    value: Value | undefined
  ) => void;
}

export const FxSection: React.FC<FxSectionProps> = ({
  activeFxList = [],
  onApplyStageFx,
  onRemoveStageFx,
  onLiveStageFxParamChange,
}) => {
  const [dragging, setDragging] = useState(false);
  const [fxBusy, setFxBusy] = useState(false);
  const [applyBusy, setApplyBusy] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [fxBytes, setFxBytes] = useState<Uint8Array | null>(null);
  const [fxName, setFxName] = useState('effect');
  const [fxReport, setFxReport] = useState('');
  const [fxError, setFxError] = useState(false);
  const [fxNotice, setFxNotice] = useState('');
  const [fxStorageError, setFxStorageError] = useState('');

  const [installedFx, setInstalledFx] = useState<Installed[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedPack, setSelectedPack] = useState<Pack | null>(null);
  const [selectedEffectFileByItem, setSelectedEffectFileByItem] = useState<Record<string, string>>({});
  const [selectedTargetByItem, setSelectedTargetByItem] = useState<Record<string, FxTargetScope>>({});
  const [paramValues, setParamValues] = useState<Record<string, Value>>({});
  const [switchDrafts, setSwitchDrafts] = useState<Record<string, string>>({});
  const [selectedReport, setSelectedReport] = useState('');
  const [loadingSelected, setLoadingSelected] = useState(false);

  const fxPackRef = useRef<FxPack | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const disposeActiveFxPack = () => {
    if (fxPackRef.current) {
      fxPackRef.current.dispose();
      fxPackRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      disposeActiveFxPack();
    };
  }, []);

  const refreshInstalledFx = async (): Promise<Installed[]> => {
    try {
      const items = await listInstalled();
      setInstalledFx(items);
      setFxStorageError('');
      return items;
    } catch {
      setFxStorageError('Storage tak boleh dipakai di sini.');
      return [];
    }
  };

  useEffect(() => {
    void refreshInstalledFx();
  }, []);

  const hydrateSelectedItem = async (item: Installed) => {
    setLoadingSelected(true);
    setSelectedReport('');
    try {
      const pack = await importPack(item.bytes);
      disposeActiveFxPack();
      const fx = new FxPack(pack, {} as unknown as Host);
      const hydrated: Record<string, Value> = {};

      for (const [file, eff] of Object.entries(pack.manifest.effects)) {
        for (const p of eff.params) {
          const key = `${file}:${p.name}`;
          const saved = item.params?.[key];
          if (saved !== undefined) {
            fx.setParam(file, p.name, saved as Value);
            hydrated[key] = saved as Value;
          }
        }
      }

      const nextDrafts: Record<string, string> = {};
      for (const swList of Object.values(pack.manifest.switches)) {
        for (const sw of swList) {
          nextDrafts[sw.name] = pack.manifest.overrides[sw.name] ?? sw.value;
        }
      }

      fxPackRef.current = fx;
      setSelectedId(item.id);
      setSelectedPack(pack);
      const activeForItem = activeFxList.find((fxStatus) => fxStatus.installedId === item.id);
      const defaultFile =
        activeForItem?.effectFile ??
        pickDefaultMainEffect(pack.manifest) ??
        pack.manifest.main[0] ??
        Object.keys(pack.manifest.effects)[0];
      if (defaultFile) {
        setSelectedEffectFileByItem((prev) => ({
          ...prev,
          [item.id]: prev[item.id] && pack.manifest.effects[prev[item.id]] ? prev[item.id] : defaultFile,
        }));
      }
      setParamValues(hydrated);
      setSwitchDrafts(nextDrafts);
      setSelectedReport(report(pack.manifest));
    } catch (err) {
      setSelectedId(item.id);
      setSelectedPack(null);
      setParamValues({});
      setSwitchDrafts({});
      setSelectedReport(`Gagal buka effect: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoadingSelected(false);
    }
  };

  const handleToggleSelectInstalled = async (item: Installed) => {
    if (selectedId === item.id) {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      disposeActiveFxPack();
      setSelectedId(null);
      setSelectedPack(null);
      setParamValues({});
      setSwitchDrafts({});
      setSelectedReport('');
      return;
    }
    await hydrateSelectedItem(item);
  };

  const handleFxFiles = async (files: FileList | File[]) => {
    const file = files instanceof FileList ? files.item(0) : files[0];
    if (!file) return;
    setFxBusy(true);
    setFxBytes(null);
    setFxError(false);
    setFxNotice('');
    setFxReport('Sedang convert...');
    try {
      const nextName = file.name.replace(/\.(zip|mmdfx)$/i, '') || 'effect';
      setFxName(nextName);
      const data = await file.arrayBuffer();
      const pack = /\.mmdfx$/i.test(file.name)
        ? await importPack(data)
        : await importEffectZip(data, nextName);
      const packed = await exportPack(pack);
      const analyses = analyzeAllFxEffects(pack.manifest);
      const analysisText = formatAnalysisSummary(analyses, pack.manifest.main);
      setFxBytes(packed);
      setFxReport(
        `${report(pack.manifest)}${analysisText}\n\n(OK = berjaya diterjemah. Belum tentu rupa sama macam MMD PC.)`
      );
    } catch (err) {
      setFxError(true);
      setFxReport(`Gagal: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setFxBusy(false);
    }
  };

  const handleExportFx = () => {
    if (!fxBytes) return;
    const url = URL.createObjectURL(new Blob([fxBytes as BlobPart]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fxName}.mmdfx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleInstallFx = async () => {
    if (!fxBytes) return;
    setFxBusy(true);
    setFxNotice('');
    try {
      const newId = await install(fxName, fxBytes);
      const items = await refreshInstalledFx();
      setFxNotice(`Dipasang kekal: ${fxName} (${Math.ceil(fxBytes.length / 1024)} KB)`);
      const newlyInstalled = items.find((it) => it.id === newId);
      if (newlyInstalled) {
        await hydrateSelectedItem(newlyInstalled);
      }
    } catch (err) {
      setFxStorageError(`Gagal pasang: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setFxBusy(false);
    }
  };

  const handleApplyFxToStage = async (
    item: Installed,
    explicitFile?: string,
    explicitTarget?: FxTargetScope
  ) => {
    if (!onApplyStageFx) return;
    setApplyBusy(true);
    setApplyError('');
    setFxNotice('');
    try {
      const chosenFile = explicitFile ?? selectedEffectFileByItem[item.id];
      const chosenTarget = explicitTarget ?? selectedTargetByItem[item.id] ?? 'auto';
      const status = await onApplyStageFx(item, chosenFile, chosenTarget);
      setSelectedEffectFileByItem((prev) => ({ ...prev, [item.id]: status.effectFile }));
      const reflNote = status.disabledBuiltinReflection
        ? ' · Pantulan lantai app dimatikan'
        : '';
      setFxNotice(
        `Applied [${status.targetSummary}]: ${status.name} · ${status.effectFile} (${status.meshCount} mesh)${reflNote}`
      );
    } catch (err) {
      setApplyError(`Gagal apply FX: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setApplyBusy(false);
    }
  };

  const handleRemoveFxSlot = (slot?: ActiveFxSlotKey) => {
    setApplyError('');
    onRemoveStageFx?.(slot);
    setFxNotice(
      slot
        ? `FX [${slot}] dibuang. Material asal dipulihkan.`
        : 'Semua FX dibuang. Material asal dipulihkan.'
    );
  };

  const handleUninstallFx = async (item: Installed) => {
    setFxBusy(true);
    setFxNotice('');
    setApplyError('');
    try {
      for (const activeEntry of activeFxList) {
        if (activeEntry.installedId === item.id) {
          onRemoveStageFx?.(activeEntry.slot);
        }
      }
      await uninstall(item.id);
      if (selectedId === item.id) {
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        disposeActiveFxPack();
        setSelectedId(null);
        setSelectedPack(null);
        setParamValues({});
        setSwitchDrafts({});
        setSelectedReport('');
      }
      await refreshInstalledFx();
    } catch (err) {
      setFxStorageError(`Gagal buang: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setFxBusy(false);
    }
  };

  const persistParams = (targetId: string, nextObj: Record<string, Value>, immediate: boolean) => {
    setInstalledFx((prev) =>
      prev.map((it) => (it.id === targetId ? { ...it, params: nextObj } : it))
    );
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (immediate) {
      void saveParams(targetId, nextObj).catch((err) => {
        setFxStorageError(`Gagal simpan param: ${err instanceof Error ? err.message : String(err)}`);
      });
    } else {
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void saveParams(targetId, nextObj).catch((err) => {
          setFxStorageError(`Gagal simpan param: ${err instanceof Error ? err.message : String(err)}`);
        });
      }, 120);
    }
  };

  const handleParamChange = (
    file: string,
    param: ParamInfo,
    nextValue: Value,
    immediate = true
  ) => {
    const fx = fxPackRef.current;
    if (!fx || !selectedId) return;
    fx.setParam(file, param.name, nextValue);
    const key = `${file}:${param.name}`;
    const isDefault = valuesEqual(nextValue, param.def);
    const nextMap: Record<string, Value> = { ...paramValues, [key]: nextValue };
    if (isDefault) {
      fx.params.delete(key);
      delete nextMap[key];
    }
    setParamValues(nextMap);
    persistParams(selectedId, nextMap, immediate);
    onLiveStageFxParamChange?.(selectedId, file, param.name, isDefault ? undefined : nextValue);
  };

  const handleApplySwitchOverride = async (switchName: string, nextVal: string) => {
    if (!selectedPack || !selectedId) return;
    const currentItem = installedFx.find((it) => it.id === selectedId);
    if (!currentItem) return;

    const trimmed = nextVal.trim();
    if (!trimmed) return;

    const appliedEntries = activeFxList.filter((e) => e.installedId === currentItem.id);

    setFxBusy(true);
    setFxNotice('');
    setApplyError('');
    try {
      const nextOverrides: Record<string, string> = {
        ...selectedPack.manifest.overrides,
        [switchName]: trimmed,
      };
      const nextManifest = convertPackage(
        selectedPack.files,
        selectedPack.manifest.name,
        nextOverrides
      );
      const nextPack: Pack = { files: selectedPack.files, manifest: nextManifest };
      const nextBytes = await exportPack(nextPack);

      for (const entry of appliedEntries) {
        onRemoveStageFx?.(entry.slot);
      }
      const newId = await install(currentItem.name, nextBytes, paramValues);
      await uninstall(currentItem.id);
      const items = await refreshInstalledFx();
      const updatedItem = items.find((it) => it.id === newId);
      if (updatedItem) {
        await hydrateSelectedItem(updatedItem);
        if (appliedEntries.length > 0 && onApplyStageFx) {
          for (const entry of appliedEntries) {
            const status = await onApplyStageFx(updatedItem, entry.effectFile, entry.slot);
            setSelectedEffectFileByItem((prev) => ({
              ...prev,
              [updatedItem.id]: status.effectFile,
            }));
          }
        }
      }
      setFxNotice(`Suis ${switchName} = ${trimmed} (ditukar & disimpan)`);
    } catch (err) {
      setFxStorageError(`Gagal tukar suis: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setFxBusy(false);
    }
  };

  const handleResetSelected = async () => {
    if (!selectedPack || !selectedId) return;
    const currentItem = installedFx.find((it) => it.id === selectedId);
    if (!currentItem) return;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const appliedEntries = activeFxList.filter((e) => e.installedId === currentItem.id);

    setFxBusy(true);
    setFxNotice('');
    setApplyError('');
    try {
      if (fxPackRef.current) {
        fxPackRef.current.params.clear();
      }
      setParamValues({});

      const hasOverrides = Object.keys(selectedPack.manifest.overrides).length > 0;
      if (hasOverrides) {
        for (const entry of appliedEntries) {
          onRemoveStageFx?.(entry.slot);
        }
        const nextManifest = convertPackage(selectedPack.files, selectedPack.manifest.name, {});
        const nextPack: Pack = { files: selectedPack.files, manifest: nextManifest };
        const nextBytes = await exportPack(nextPack);
        const newId = await install(currentItem.name, nextBytes, {});
        await uninstall(currentItem.id);
        const items = await refreshInstalledFx();
        const resetItem = items.find((it) => it.id === newId);
        if (resetItem) {
          await hydrateSelectedItem(resetItem);
          if (appliedEntries.length > 0 && onApplyStageFx) {
            for (const entry of appliedEntries) {
              const status = await onApplyStageFx(resetItem, entry.effectFile, entry.slot);
              setSelectedEffectFileByItem((prev) => ({
                ...prev,
                [resetItem.id]: status.effectFile,
              }));
            }
          }
        }
      } else {
        await saveParams(selectedId, {});
        setInstalledFx((prev) =>
          prev.map((it) => (it.id === selectedId ? { ...it, params: {} } : it))
        );
        if (appliedEntries.length > 0 && onLiveStageFxParamChange) {
          for (const [file, eff] of Object.entries(selectedPack.manifest.effects)) {
            for (const p of eff.params) {
              onLiveStageFxParamChange(selectedId, file, p.name, undefined);
            }
          }
        }
      }
      setFxNotice(`Tetapan ${currentItem.name} ditetapkan semula.`);
    } catch (err) {
      setFxStorageError(`Gagal reset: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setFxBusy(false);
    }
  };

  const selectedAnalyses = useMemo(() => {
    if (!selectedPack) return {} as Record<string, FxEffectAnalysis>;
    return analyzeAllFxEffects(selectedPack.manifest);
  }, [selectedPack]);

  const effectParamGroups = useMemo(() => {
    if (!selectedPack) return [];
    return Object.entries(selectedPack.manifest.effects)
      .filter(([, eff]) => eff.params.length > 0)
      .map(([file, eff]) => ({ file, params: eff.params }));
  }, [selectedPack]);

  const switchGroups = useMemo(() => {
    if (!selectedPack) return [] as { file: string; switches: Switch[] }[];
    return Object.entries(selectedPack.manifest.switches)
      .filter(([, list]) => list.length > 0)
      .map(([file, switches]) => ({ file, switches }));
  }, [selectedPack]);

  const hasCustomizations = useMemo(() => {
    if (Object.keys(paramValues).length > 0) return true;
    if (selectedPack && Object.keys(selectedPack.manifest.overrides).length > 0) return true;
    return false;
  }, [paramValues, selectedPack]);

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
      void handleFxFiles(e.dataTransfer.files);
    }
  };

  return (
    <section className="pt-3.5 border-t border-white/[0.10] space-y-2">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-zinc-400 truncate">
            MME Effects (.fx)
          </span>
          {installedFx.length > 0 && (
            <span className="text-[9.5px] font-mono-tabular text-zinc-500">
              {installedFx.length}
            </span>
          )}
        </div>
      </div>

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
            dragging
              ? 'bg-cyan-400/20 neon-cyan'
              : 'bg-white/[0.06] text-zinc-300 group-hover:neon-cyan'
          }`}
        >
          {dragging ? <Upload className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold text-white truncate">
            Import FX (.zip / .mmdfx)
          </div>
          <div className="text-[9.5px] text-zinc-400 font-mono-tabular truncate">
            .zip (.fx / .fxsub) · .mmdfx
          </div>
        </div>
        <span className="min-h-[24px] px-2.5 rounded-md bg-white/[0.08] group-hover:bg-cyan-400/20 text-[9.5px] font-semibold text-zinc-100 group-hover:neon-cyan inline-flex items-center gap-1 shrink-0 transition-colors">
          <FolderOpen className="w-3 h-3" />
          <span>Browse</span>
        </span>
        <input
          type="file"
          accept=".zip,.mmdfx"
          onChange={(e) => {
            if (e.target.files?.length) void handleFxFiles(e.target.files);
            e.target.value = '';
          }}
          className="sr-only"
        />
      </label>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          disabled={!fxBytes || fxBusy}
          onClick={handleExportFx}
          className={`min-h-[30px] px-2.5 rounded-md text-[10px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
            !fxBytes || fxBusy
              ? 'bg-white/[0.04] text-zinc-500 cursor-not-allowed'
              : 'bg-white/[0.08] hover:bg-white/[0.14] text-white'
          }`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Export .mmdfx</span>
        </button>

        <button
          type="button"
          disabled={!fxBytes || fxBusy}
          onClick={() => void handleInstallFx()}
          className={`min-h-[30px] px-2.5 rounded-md text-[10px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
            !fxBytes || fxBusy
              ? 'bg-white/[0.04] text-zinc-500 cursor-not-allowed'
              : 'bg-cyan-400/[0.16] hover:bg-cyan-400/[0.24] neon-cyan border border-cyan-400/35'
          }`}
        >
          <Save className="w-3.5 h-3.5 shrink-0" />
          <span>Pasang kekal</span>
        </button>
      </div>

      {fxReport && (
        <pre
          className={`max-h-44 overflow-y-auto studio-scroll rounded-md px-2.5 py-2 text-[9.5px] font-mono-tabular whitespace-pre-wrap break-words leading-relaxed border ${
            fxError
              ? 'bg-rose-500/[0.08] border-rose-400/30 text-rose-200'
              : 'bg-black/40 border-white/[0.08] text-zinc-200'
          }`}
        >
          {fxReport}
        </pre>
      )}

      {fxNotice && (
        <div className="text-[10px] neon-cyan bg-cyan-400/[0.08] border border-cyan-400/25 rounded-md px-2.5 py-1.5">
          {fxNotice}
        </div>
      )}

      {applyError && (
        <div className="text-[10px] text-rose-300 bg-rose-500/[0.08] border border-rose-400/25 rounded-md px-2.5 py-1.5">
          {applyError}
        </div>
      )}

      {fxStorageError && (
        <div className="text-[10px] text-rose-300 bg-rose-500/[0.08] border border-rose-400/25 rounded-md px-2.5 py-1.5">
          {fxStorageError}
        </div>
      )}

      {activeFxList.length > 0 && (
        <div className="space-y-1.5">
          {activeFxList.map((entry) => (
            <div
              key={`${entry.slot}-${entry.installedId}-${entry.effectFile}`}
              className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 bg-emerald-400/[0.10] border border-emerald-400/35"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-semibold text-emerald-200 truncate">
                  Aktif [{entry.targetSummary}]: {entry.name}
                </div>
                <div className="text-[9px] font-mono-tabular text-emerald-300/80 truncate">
                  {entry.effectFile} · {entry.detectedLabel} · {entry.meshCount} mesh
                </div>
                {entry.disabledBuiltinReflection && (
                  <div className="text-[9px] text-amber-200/90 truncate">
                    Pantulan lantai app dimatikan (RT: {entry.offscreenTargets.join(', ')})
                  </div>
                )}
              </div>
              {onRemoveStageFx && (
                <button
                  type="button"
                  disabled={applyBusy}
                  onClick={() => handleRemoveFxSlot(entry.slot)}
                  className="min-h-[24px] px-2 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-[9.5px] font-semibold text-rose-200 inline-flex items-center gap-1 shrink-0 transition-colors"
                >
                  <Square className="w-2.5 h-2.5 fill-current" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {installedFx.length > 0 && (
        <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-zinc-400 truncate">
                Effect Terpasang
              </span>
              <span className="text-[9.5px] font-mono-tabular text-zinc-500">
                {installedFx.length}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            {installedFx.map((item) => {
              const isSelected = selectedId === item.id;
              const activeMatches = activeFxList.filter((e) => e.installedId === item.id);
              const isApplied = activeMatches.length > 0;
              return (
                <div key={item.id} className="space-y-2">
                  <div
                    className={`flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors ${
                      isApplied
                        ? 'bg-emerald-400/[0.11] border border-emerald-400/40'
                        : isSelected
                          ? 'bg-cyan-400/[0.11] border border-cyan-400/35'
                          : 'bg-white/[0.03] border border-transparent hover:bg-white/[0.06]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleSelectInstalled(item)}
                      className="flex-1 min-w-0 text-left py-0.5 flex items-center justify-between gap-2 bg-transparent"
                    >
                      <span
                        className={`text-[10.5px] font-medium truncate inline-flex items-center gap-1.5 ${
                          isSelected || isApplied ? 'text-white' : 'text-zinc-200'
                        }`}
                      >
                        <SlidersHorizontal
                          className={`w-3 h-3 shrink-0 ${
                            isApplied
                              ? 'text-emerald-300'
                              : isSelected
                                ? 'neon-cyan'
                                : 'text-zinc-400'
                          }`}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <span className="text-[9px] text-zinc-400 font-mono-tabular">
                          {Math.ceil(item.bytes.length / 1024)} KB
                        </span>
                        {isSelected ? (
                          <ChevronUp className="w-3 h-3 text-zinc-400" />
                        ) : (
                          <ChevronDown className="w-3 h-3 text-zinc-500" />
                        )}
                      </span>
                    </button>

                    {onApplyStageFx && (
                      isApplied ? (
                        <button
                          type="button"
                          disabled={fxBusy || applyBusy}
                          onClick={() =>
                            activeMatches.forEach((m) => handleRemoveFxSlot(m.slot))
                          }
                          className="min-h-[24px] px-2 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-[9.5px] font-semibold text-rose-200 inline-flex items-center gap-1 shrink-0 transition-colors"
                        >
                          <Square className="w-2.5 h-2.5 fill-current" />
                          <span>Remove</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={fxBusy || applyBusy}
                          onClick={() => void handleApplyFxToStage(item)}
                          className="min-h-[24px] px-2 rounded bg-cyan-400/18 hover:bg-cyan-400/28 border border-cyan-400/35 text-[9.5px] font-semibold neon-cyan inline-flex items-center gap-1 shrink-0 transition-colors"
                        >
                          <Play className="w-2.5 h-2.5 fill-current" />
                          <span>{applyBusy ? '...' : 'Apply'}</span>
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      disabled={fxBusy || applyBusy}
                      onClick={() => void handleUninstallFx(item)}
                      title={`Buang ${item.name}`}
                      aria-label={`Buang ${item.name}`}
                      className="w-6 h-6 rounded flex items-center justify-center text-zinc-500 hover:text-rose-400 hover:bg-white/[0.08] shrink-0 bg-transparent transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  {isSelected && (
                    <div className="rounded-md bg-black/35 border border-white/[0.08] p-2.5 space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/[0.06]">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-zinc-300 truncate">
                          Tetapan Effect
                        </span>
                        <button
                          type="button"
                          disabled={fxBusy || applyBusy || !selectedPack || !hasCustomizations}
                          onClick={() => void handleResetSelected()}
                          className={`min-h-[22px] px-2 rounded inline-flex items-center gap-1 text-[9.5px] font-semibold transition-colors ${
                            fxBusy || applyBusy || !selectedPack || !hasCustomizations
                              ? 'bg-white/[0.03] text-zinc-600 cursor-not-allowed'
                              : 'bg-white/[0.08] hover:bg-white/[0.14] text-zinc-200'
                          }`}
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>Reset</span>
                        </button>
                      </div>

                      {!loadingSelected && selectedPack && onApplyStageFx && (() => {
                        const fileList = selectedPack.manifest.main.length
                          ? selectedPack.manifest.main
                          : Object.keys(selectedPack.manifest.effects);
                        const chosenFile =
                          selectedEffectFileByItem[item.id] ??
                          pickDefaultMainEffect(selectedPack.manifest) ??
                          fileList[0] ??
                          '';
                        const info = selectedAnalyses[chosenFile];
                        const chosenTarget = selectedTargetByItem[item.id] ?? 'auto';
                        return (
                          <div className="space-y-2 pb-2 border-b border-white/[0.06]">
                            {info && (
                              <div className="rounded bg-white/[0.04] border border-white/[0.08] px-2 py-1.5 space-y-0.5">
                                <div className="flex items-center justify-between gap-2 text-[9.5px]">
                                  <span className="font-semibold text-cyan-200 truncate">
                                    Dikesan: {info.label}
                                  </span>
                                  <span className="font-mono-tabular text-zinc-400 uppercase shrink-0">
                                    {info.recommendedTarget}
                                  </span>
                                </div>
                                <div className="text-[9px] text-zinc-400 leading-snug break-words">
                                  {info.reason}
                                </div>
                                {info.hasFloorReflection && (
                                  <div className="text-[9px] text-amber-200/90 leading-snug">
                                    Pantulan lantai terbina app akan dimatikan semasa FX ini aktif.
                                  </div>
                                )}
                              </div>
                            )}

                            {fileList.length > 1 && (
                              <div className="space-y-1">
                                <div className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-zinc-400">
                                  Fail .fx ({fileList.length})
                                </div>
                                <select
                                  value={chosenFile}
                                  onChange={(e) => {
                                    const nextFile = e.target.value;
                                    setSelectedEffectFileByItem((prev) => ({
                                      ...prev,
                                      [item.id]: nextFile,
                                    }));
                                  }}
                                  className="w-full min-w-0 h-7 px-2 rounded bg-black/50 border border-white/[0.12] text-[10px] font-mono-tabular text-white focus:outline-none focus:border-cyan-400/60"
                                >
                                  {fileList.map((fxFile) => {
                                    const a = selectedAnalyses[fxFile];
                                    const suffix = a ? ` — ${a.label}` : '';
                                    return (
                                      <option key={fxFile} value={fxFile}>
                                        {fxFile}
                                        {suffix}
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>
                            )}

                            <div className="space-y-1">
                              <div className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-zinc-400">
                                Sasaran Apply
                              </div>
                              <div className="flex items-center gap-1 flex-wrap">
                                {FX_TARGET_OPTIONS.map((opt) => {
                                  const activeOpt = chosenTarget === opt.value;
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      disabled={fxBusy || applyBusy}
                                      onClick={() =>
                                        setSelectedTargetByItem((prev) => ({
                                          ...prev,
                                          [item.id]: opt.value,
                                        }))
                                      }
                                      className={`min-h-[22px] px-2 rounded text-[9px] font-semibold transition-colors ${
                                        activeOpt
                                          ? 'bg-cyan-400/22 neon-cyan border border-cyan-400/45'
                                          : 'bg-white/[0.05] text-zinc-400 hover:text-zinc-200 border border-transparent'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  disabled={fxBusy || applyBusy}
                                  onClick={() =>
                                    void handleApplyFxToStage(item, chosenFile, chosenTarget)
                                  }
                                  className="ml-auto min-h-[24px] px-2.5 rounded bg-cyan-400/18 hover:bg-cyan-400/28 border border-cyan-400/35 text-[9.5px] font-semibold neon-cyan shrink-0 transition-colors"
                                >
                                  {isApplied ? 'Apply semula' : 'Apply'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {loadingSelected && (
                        <div className="text-[10px] text-zinc-400">Membuka parameter effect...</div>
                      )}

                      {!loadingSelected &&
                        selectedPack &&
                        effectParamGroups.length === 0 &&
                        switchGroups.length === 0 && (
                          <div className="text-[10px] text-zinc-400">
                            Effect ini tiada parameter atau suis #define boleh ubah.
                          </div>
                        )}

                      {/* #define switches (re-convert with overrides) */}
                      {!loadingSelected && switchGroups.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-zinc-400">
                            Switches (#define)
                          </div>
                          {switchGroups.map(({ file, switches }) => (
                            <div key={`sw-grp-${file}`} className="space-y-1.5">
                              {switchGroups.length > 1 && (
                                <div className="text-[9px] font-mono-tabular text-zinc-500 truncate">
                                  {file}
                                </div>
                              )}
                              {switches.map((sw) => {
                                const currentVal =
                                  selectedPack?.manifest.overrides[sw.name] ?? sw.value;
                                const draftVal = switchDrafts[sw.name] ?? currentVal;
                                const isBinary = currentVal === '0' || currentVal === '1';
                                const isChanged =
                                  selectedPack?.manifest.overrides[sw.name] !== undefined;
                                return (
                                  <div
                                    key={`${file}-sw-${sw.name}`}
                                    className="flex items-center justify-between gap-2 rounded bg-white/[0.03] px-2 py-1.5"
                                  >
                                    <span
                                      className={`text-[10px] font-mono-tabular truncate ${
                                        isChanged ? 'neon-cyan' : 'text-zinc-200'
                                      }`}
                                      title={sw.name}
                                    >
                                      {sw.name}
                                    </span>

                                    {isBinary ? (
                                      <button
                                        type="button"
                                        disabled={fxBusy}
                                        onClick={() =>
                                          void handleApplySwitchOverride(
                                            sw.name,
                                            currentVal === '1' ? '0' : '1'
                                          )
                                        }
                                        className={`min-h-[22px] px-2 rounded text-[9.5px] font-mono-tabular font-semibold transition-colors shrink-0 ${
                                          currentVal === '1'
                                            ? 'bg-cyan-400/20 neon-cyan border border-cyan-400/35'
                                            : 'bg-white/[0.06] text-zinc-400 hover:text-zinc-200'
                                        }`}
                                      >
                                        {currentVal === '1' ? 'ON (1)' : 'OFF (0)'}
                                      </button>
                                    ) : (
                                      <div className="flex items-center gap-1 shrink-0">
                                        <input
                                          type="text"
                                          value={draftVal}
                                          onChange={(e) =>
                                            setSwitchDrafts((prev) => ({
                                              ...prev,
                                              [sw.name]: e.target.value,
                                            }))
                                          }
                                          className="w-14 h-6 px-1.5 rounded bg-black/50 border border-white/[0.12] text-[10px] font-mono-tabular text-white text-right focus:outline-none focus:border-cyan-400/60"
                                        />
                                        <button
                                          type="button"
                                          disabled={fxBusy || draftVal === currentVal}
                                          onClick={() =>
                                            void handleApplySwitchOverride(sw.name, draftVal)
                                          }
                                          className={`min-h-[24px] px-2 rounded text-[9.5px] font-semibold transition-colors ${
                                            fxBusy || draftVal === currentVal
                                              ? 'bg-white/[0.04] text-zinc-500 cursor-not-allowed'
                                              : 'bg-cyan-400/20 hover:bg-cyan-400/30 neon-cyan'
                                          }`}
                                        >
                                          Guna
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Parameter controls from manifest.effects[file].params */}
                      {!loadingSelected &&
                        effectParamGroups.map(({ file, params }) => (
                          <div key={`p-grp-${file}`} className="space-y-2.5 pt-1 border-t border-white/[0.06] first:border-t-0 first:pt-0">
                            {effectParamGroups.length > 1 && (
                              <div className="text-[9px] font-mono-tabular text-zinc-400 truncate">
                                {file}
                              </div>
                            )}
                            {params.map((p) => {
                              const key = `${file}:${p.name}`;
                              const curVal =
                                paramValues[key] ?? fxPackRef.current?.getParam(file, p.name) ?? p.def;

                              if (p.widget === 'checkbox') {
                                const checked = Boolean(curVal);
                                const isChanged = !valuesEqual(checked, Boolean(p.def));
                                return (
                                  <div
                                    key={key}
                                    className="flex items-center justify-between gap-2 py-0.5"
                                  >
                                    <span
                                      className={`text-[10.5px] font-medium truncate ${
                                        isChanged ? 'text-white' : 'text-zinc-200'
                                      }`}
                                    >
                                      {p.label}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleParamChange(file, p, !checked, true)}
                                      className={`min-h-[24px] px-2.5 rounded text-[9.5px] font-semibold transition-colors shrink-0 ${
                                        checked
                                          ? 'bg-cyan-400/20 neon-cyan border border-cyan-400/35'
                                          : 'bg-white/[0.06] text-zinc-400 hover:text-zinc-200'
                                      }`}
                                    >
                                      {checked ? 'ON' : 'OFF'}
                                    </button>
                                  </div>
                                );
                              }

                              if (p.widget === 'color') {
                                const hex = rgbArrayToHex(curVal);
                                const vec = Array.isArray(curVal)
                                  ? curVal
                                  : [Number(curVal), Number(curVal), Number(curVal)];
                                const defVec = Array.isArray(p.def)
                                  ? p.def
                                  : [Number(p.def), Number(p.def), Number(p.def)];
                                const isChanged = !valuesEqual(vec, defVec);
                                return (
                                  <div key={key} className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2 py-0.5">
                                      <span
                                        className={`text-[10.5px] font-medium truncate ${
                                          isChanged ? 'text-white' : 'text-zinc-200'
                                        }`}
                                      >
                                        {p.label}
                                      </span>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <span className="text-[9.5px] font-mono-tabular text-zinc-400 uppercase">
                                          {hex}
                                        </span>
                                        <input
                                          type="color"
                                          value={hex}
                                          aria-label={p.label}
                                          onChange={(e) =>
                                            handleParamChange(
                                              file,
                                              p,
                                              hexToRgbArray(e.target.value, vec),
                                              false
                                            )
                                          }
                                          className="w-7 h-5 rounded cursor-pointer bg-transparent border border-white/20 p-0"
                                        />
                                      </div>
                                    </div>
                                    {vec.length >= 4 && (
                                      <SliderRow
                                        label={`${p.label} Alpha`}
                                        value={Number(vec[3] ?? 1)}
                                        defaultValue={Number(defVec[3] ?? 1)}
                                        min={0}
                                        max={1}
                                        step={0.01}
                                        onChange={(a) => {
                                          const next = [
                                            Number(vec[0] ?? 1),
                                            Number(vec[1] ?? 1),
                                            Number(vec[2] ?? 1),
                                            a,
                                          ];
                                          handleParamChange(file, p, next, false);
                                        }}
                                      />
                                    )}
                                  </div>
                                );
                              }

                              if (p.widget === 'vector') {
                                const vec = Array.isArray(curVal)
                                  ? curVal.map(Number)
                                  : [Number(curVal)];
                                const defVec = Array.isArray(p.def)
                                  ? p.def.map(Number)
                                  : [Number(p.def)];
                                const axes = ['X', 'Y', 'Z', 'W'];
                                return (
                                  <div key={key} className="space-y-1.5">
                                    <div className="text-[10.5px] font-medium text-zinc-200 truncate">
                                      {p.label}
                                    </div>
                                    <div className="pl-2 border-l border-white/[0.08] space-y-1.5">
                                      {vec.map((v, idx) => {
                                        const defAxis = defVec[idx] ?? 0;
                                        const range = deriveComponentRange(defAxis);
                                        return (
                                          <SliderRow
                                            key={`${key}-${idx}`}
                                            label={axes[idx] ?? `#${idx}`}
                                            value={v}
                                            defaultValue={defAxis}
                                            min={p.min ?? range.min}
                                            max={p.max ?? range.max}
                                            step={range.step}
                                            onChange={(nextAxis) => {
                                              const nextVec = [...vec];
                                              nextVec[idx] = nextAxis;
                                              handleParamChange(file, p, nextVec, false);
                                            }}
                                          />
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              }

                              const numVal = Array.isArray(curVal)
                                ? Number(curVal[0] ?? 0)
                                : Number(curVal ?? 0);
                              const defVal = Array.isArray(p.def)
                                ? Number(p.def[0] ?? 0)
                                : Number(p.def ?? 0);
                              const range = deriveSliderRange(p);
                              return (
                                <SliderRow
                                  key={key}
                                  label={p.label}
                                  value={numVal}
                                  defaultValue={defVal}
                                  min={range.min}
                                  max={range.max}
                                  step={range.step}
                                  onChange={(nextNum) =>
                                    handleParamChange(
                                      file,
                                      p,
                                      range.isInt ? Math.round(nextNum) : nextNum,
                                      false
                                    )
                                  }
                                />
                              );
                            })}
                          </div>
                        ))}

                      {selectedReport && !loadingSelected && (
                        <details className="pt-1 border-t border-white/[0.06]">
                          <summary className="text-[9.5px] text-zinc-400 cursor-pointer hover:text-zinc-200 select-none">
                            Status convert ({selectedPack?.manifest.main.length ?? 0} fail .fx)
                          </summary>
                          <pre className="mt-1.5 max-h-32 overflow-y-auto studio-scroll rounded bg-black/40 border border-white/[0.06] px-2 py-1.5 text-[9px] font-mono-tabular whitespace-pre-wrap break-words text-zinc-300">
                            {selectedReport}
                          </pre>
                        </details>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
