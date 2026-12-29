// Completely isolated Dock Tab for Fun Testing features.
// Reads/writes FunTestingConfig directly via the isolated FunTestingController bridge.

import React, { useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Film,
  FlaskConical,
  Power,
  RotateCcw,
  Waves,
} from 'lucide-react';
import {
  DEFAULT_FUN_FRAME_PACER,
  DEFAULT_FUN_POST_FX,
  DEFAULT_FUN_RIGID_BODY,
  DEFAULT_FUN_SOFT_BODY,
  DEFAULT_FUN_WIGGLE2,
  type FunTestingAgxLook,
  type FunTestingBoneTarget,
  type FunTestingConfig,
  type FunTestingPacingMode,
  type FunTestingTelemetry,
} from '../../fun_testing/types';
import { SliderRow } from './SliderRow';

export interface FunTestingTabProps {
  config: FunTestingConfig;
  onChange: (next: FunTestingConfig) => void;
  onResetAll: () => void;
  getTelemetry?: () => FunTestingTelemetry;
}

const AGX_LOOKS: { id: FunTestingAgxLook; label: string }[] = [
  { id: 'base', label: 'Base' },
  { id: 'punchy', label: 'Punchy' },
  { id: 'golden', label: 'Golden' },
  { id: 'cool_cinema', label: 'Cool' },
];

const PACING_MODES: { id: FunTestingPacingMode; label: string }[] = [
  { id: 'swappy_grid', label: 'Swappy Grid' },
  { id: 'smooth_ema', label: 'Smooth EMA' },
  { id: 'adaptive_drop', label: 'Adaptive' },
  { id: 'native_pass', label: 'Native' },
];

const BONE_TARGETS: { id: FunTestingBoneTarget; label: string }[] = [
  { id: 'hair', label: 'Hair' },
  { id: 'skirt', label: 'Skirt' },
  { id: 'cape', label: 'Cape' },
  { id: 'tail', label: 'Tail' },
  { id: 'accessory', label: 'Acc' },
  { id: 'all', label: 'All' },
];

export const FunTestingTab: React.FC<FunTestingTabProps> = React.memo(
  ({ config, onChange, onResetAll, getTelemetry }) => {
    const [advOpen, setAdvOpen] = useState<Record<string, boolean>>({});
    const [telemetry, setTelemetry] = useState<FunTestingTelemetry | null>(null);

    useEffect(() => {
      if (!config.masterEnabled || !getTelemetry) {
        setTelemetry(null);
        return;
      }
      setTelemetry(getTelemetry());
      const id = window.setInterval(() => {
        setTelemetry(getTelemetry());
      }, 650);
      return () => window.clearInterval(id);
    }, [config.masterEnabled, getTelemetry]);

    const toggleAdv = (key: string) =>
      setAdvOpen((prev) => ({ ...prev, [key]: !prev[key] }));

    const patchPost = (p: Partial<FunTestingConfig['postFx']>) =>
      onChange({ ...config, postFx: { ...config.postFx, ...p } });
    const patchPacer = (p: Partial<FunTestingConfig['framePacer']>) =>
      onChange({ ...config, framePacer: { ...config.framePacer, ...p } });
    const patchWiggle = (p: Partial<FunTestingConfig['wiggle2']>) =>
      onChange({ ...config, wiggle2: { ...config.wiggle2, ...p } });
    const patchSoft = (p: Partial<FunTestingConfig['softBody']>) =>
      onChange({ ...config, softBody: { ...config.softBody, ...p } });
    const patchRigid = (p: Partial<FunTestingConfig['rigidBody']>) =>
      onChange({ ...config, rigidBody: { ...config.rigidBody, ...p } });

    const renderTargetToggles = (
      targets: Record<FunTestingBoneTarget, boolean>,
      onToggle: (t: FunTestingBoneTarget) => void
    ) => (
      <div className="flex flex-wrap gap-1 pt-1">
        {BONE_TARGETS.map((bt) => (
          <button
            key={bt.id}
            type="button"
            onClick={() => onToggle(bt.id)}
            className={`min-h-[20px] px-2 rounded text-[9px] font-semibold border transition-colors ${
              targets[bt.id]
                ? 'border-cyan-400/70 bg-cyan-400/15 neon-cyan'
                : 'border-white/15 bg-[#0d1016] text-zinc-400'
            }`}
          >
            {bt.label}
          </button>
        ))}
      </div>
    );

    const masterOn = config.masterEnabled;

    return (
      <div className="space-y-2.5 text-xs">
        {/* Isolated Master Sandbox Header */}
        <div className="space-y-2 pb-2 border-b border-white/15">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-1.5">
              <FlaskConical className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <h3 className="metallic-title-plate font-bold uppercase text-[10.5px] leading-tight">
                  Fun Testing (Isolated)
                </h3>
                <p className="text-[9px] text-zinc-400 leading-snug">
                  Kod asing sepenuhnya. Matikan suis bila-bila masa tanpa ganggu sistem utama.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onResetAll}
                className="min-h-[24px] px-1.5 rounded border border-white/25 bg-[#0d1016] text-zinc-300 text-[9px] font-semibold flex items-center gap-0.5 hover:bg-white/10"
                title="Reset semua Fun Testing ke nilai asal"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...config, masterEnabled: !masterOn })}
                className={`min-h-[24px] px-2.5 rounded text-[9.5px] font-bold border flex items-center gap-1 transition-colors ${
                  masterOn
                    ? 'border-cyan-400 bg-cyan-400/20 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Power className="w-2.5 h-2.5" />
                <span>{masterOn ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>

          {telemetry?.errorMsg && (
            <div className="px-2 py-1.5 rounded bg-rose-950/70 border border-rose-400/40 text-[9.5px] text-rose-200">
              Auto-safe fallback triggered: {telemetry.errorMsg}
            </div>
          )}

          {masterOn && telemetry && (
            <div className="grid grid-cols-3 gap-1 px-2 py-1 rounded bg-[#090b0f] border border-white/15 text-[9px] font-mono text-zinc-300">
              <div>Hz: {telemetry.measuredHz}</div>
              <div>Jitter: {telemetry.jitterMs.toFixed(1)}ms</div>
              <div>Bones: {telemetry.trackedBones}</div>
            </div>
          )}
        </div>

        <div className={masterOn ? 'space-y-2.5' : 'space-y-2.5 opacity-60 pointer-events-none'}>
          {/* 1. Cinema Post-Processing (AgX + CAS + Halation + Anamorphic + Grain) */}
          <section className="space-y-2 bg-[#090b0f]/85 p-2 rounded-lg border border-white/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Film className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="metallic-title-plate font-semibold text-[10px] truncate">
                  Cinema Post-FX (AgX + CAS)
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => patchPost({ ...DEFAULT_FUN_POST_FX })}
                  className="min-h-[20px] px-1.5 rounded border border-white/20 bg-[#0d1016] text-zinc-300 text-[9px]"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => patchPost({ enabled: !config.postFx.enabled })}
                  className={`min-h-[20px] px-2 rounded text-[9px] font-bold border ${
                    config.postFx.enabled
                      ? 'border-cyan-400 bg-cyan-400/20 neon-cyan'
                      : 'border-white/20 bg-[#0d1016] text-zinc-400'
                  }`}
                >
                  {config.postFx.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {config.postFx.enabled && (
              <div className="space-y-1.5 pt-1 border-t border-white/10">
                {/* Basic Looks */}
                <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                  {AGX_LOOKS.map((lk) => (
                    <button
                      key={lk.id}
                      type="button"
                      onClick={() => patchPost({ agxLook: lk.id })}
                      className={`shrink-0 min-h-[20px] px-2 rounded text-[9px] font-semibold border ${
                        config.postFx.agxLook === lk.id
                          ? 'border-cyan-400 bg-cyan-400/15 neon-cyan'
                          : 'border-white/15 bg-[#0d1016] text-zinc-300'
                      }`}
                    >
                      {lk.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => patchPost({ agxEnabled: !config.postFx.agxEnabled })}
                    className={`shrink-0 min-h-[20px] px-2 rounded text-[9px] font-semibold border ${
                      config.postFx.agxEnabled
                        ? 'border-white/60 bg-zinc-800 text-white'
                        : 'border-white/15 bg-[#0d1016] text-zinc-400'
                    }`}
                  >
                    AgX: {config.postFx.agxEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Basic Controls */}
                <SliderRow label="1. Exposure" description="Linear camera exposure before AgX filmic shoulder roll-off." value={config.postFx.exposure} defaultValue={DEFAULT_FUN_POST_FX.exposure} min={0.4} max={2.0} step={0.02} onChange={(v) => patchPost({ exposure: v })} />
                <SliderRow label="2. CAS Sharpness" description="AMD FidelityFX Contrast-Adaptive Sharpening for crisp eyes, hair & lace without halos." value={config.postFx.casSharpness} defaultValue={DEFAULT_FUN_POST_FX.casSharpness} min={0} max={1.0} step={0.02} onChange={(v) => patchPost({ casSharpness: v })} />
                <SliderRow label="3. Local Micro-Contrast" description="Subtle midtone clarity separating character silhouette from stage." value={config.postFx.microContrast} defaultValue={DEFAULT_FUN_POST_FX.microContrast} min={0} max={0.65} step={0.02} onChange={(v) => patchPost({ microContrast: v })} />
                <SliderRow label="4. Film Halation" description="Red-shifted optical halation scatter strictly around true specular highlights." value={config.postFx.halationStrength} defaultValue={DEFAULT_FUN_POST_FX.halationStrength} min={0} max={0.75} step={0.02} rose onChange={(v) => patchPost({ halationStrength: v })} />
                <SliderRow label="5. Anamorphic Streak" description="Restrained horizontal cinema lens flare on bright stage sparks." value={config.postFx.anamorphicStrength} defaultValue={DEFAULT_FUN_POST_FX.anamorphicStrength} min={0} max={0.6} step={0.01} onChange={(v) => patchPost({ anamorphicStrength: v })} />
                <SliderRow label="6. Lens Vignette" description="Physical cosine-4th optical falloff framing the center subject." value={config.postFx.vignetteStrength} defaultValue={DEFAULT_FUN_POST_FX.vignetteStrength} min={0} max={0.85} step={0.02} onChange={(v) => patchPost({ vignetteStrength: v })} />

                <button
                  type="button"
                  onClick={() => toggleAdv('post')}
                  className="w-full min-h-[22px] px-2 rounded bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 text-[9.5px] font-semibold flex items-center justify-between"
                >
                  <span>Advanced Color &amp; Optics (12)</span>
                  {advOpen.post ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                </button>

                {advOpen.post && (
                  <div className="space-y-1.5 pt-1">
                    <SliderRow label="7. Halation Threshold" description="Luminance floor before red film halation activates." value={config.postFx.halationThreshold} defaultValue={DEFAULT_FUN_POST_FX.halationThreshold} min={0.45} max={1.35} step={0.02} onChange={(v) => patchPost({ halationThreshold: v })} />
                    <SliderRow label="8. Halation Spread" description="Radius of film-base highlight scattering." value={config.postFx.halationSpread} defaultValue={DEFAULT_FUN_POST_FX.halationSpread} min={0.6} max={4.0} step={0.1} onChange={(v) => patchPost({ halationSpread: v })} />
                    <SliderRow label="9. Anamorphic Span" description="Horizontal stretch length of cinema highlight streak." value={config.postFx.anamorphicLength} defaultValue={DEFAULT_FUN_POST_FX.anamorphicLength} min={0.8} max={5.0} step={0.1} onChange={(v) => patchPost({ anamorphicLength: v })} />
                    <SliderRow label="10. Chromatic Dispersion" description="Edge-only radial RGB lens dispersion (center stays razor sharp)." value={config.postFx.chromaticAberration} defaultValue={DEFAULT_FUN_POST_FX.chromaticAberration} min={0} max={0.008} step={0.0002} onChange={(v) => patchPost({ chromaticAberration: v })} />
                    <SliderRow label="11. AgX Contrast" description="Contrast curve around neutral grey inside AgX log space." value={config.postFx.agxContrast} defaultValue={DEFAULT_FUN_POST_FX.agxContrast} min={0.75} max={1.45} step={0.01} onChange={(v) => patchPost({ agxContrast: v })} />
                    <SliderRow label="12. AgX Saturation" description="Post-sigmoid chroma preservation inside AgX look." value={config.postFx.agxSaturation} defaultValue={DEFAULT_FUN_POST_FX.agxSaturation} min={0.5} max={1.65} step={0.02} onChange={(v) => patchPost({ agxSaturation: v })} />
                    <SliderRow label="13. AgX Look Power" description="Midtone gamma density inside AgX film curve." value={config.postFx.agxPower} defaultValue={DEFAULT_FUN_POST_FX.agxPower} min={0.7} max={1.35} step={0.01} onChange={(v) => patchPost({ agxPower: v })} />
                    <SliderRow label="14. White Balance Temp" description="Warm/cool illuminant balance in linear space." value={config.postFx.whiteBalanceTemp} defaultValue={DEFAULT_FUN_POST_FX.whiteBalanceTemp} min={-0.5} max={0.5} step={0.02} onChange={(v) => patchPost({ whiteBalanceTemp: v })} />
                    <SliderRow label="15. Skin-Safe Vibrance" description="Boosts subtle muted colors while protecting warm skin tones." value={config.postFx.vibrance} defaultValue={DEFAULT_FUN_POST_FX.vibrance} min={-0.4} max={0.65} step={0.02} onChange={(v) => patchPost({ vibrance: v })} />
                    <SliderRow label="16. Split Shadow Cool" description="Subtle cool slate tint into shadow depth." value={config.postFx.splitToneShadowTint} defaultValue={DEFAULT_FUN_POST_FX.splitToneShadowTint} min={0} max={0.4} step={0.01} onChange={(v) => patchPost({ splitToneShadowTint: v })} />
                    <SliderRow label="17. Split Highlight Warm" description="Subtle warm film tint into specular highlights." value={config.postFx.splitToneHighlightTint} defaultValue={DEFAULT_FUN_POST_FX.splitToneHighlightTint} min={0} max={0.4} step={0.01} onChange={(v) => patchPost({ splitToneHighlightTint: v })} />
                    <SliderRow label="18. Photometric Grain" description="Fine IGN-seeded tri-chromatic film grain weighted to midtones." value={config.postFx.grainAmount} defaultValue={DEFAULT_FUN_POST_FX.grainAmount} min={0} max={0.1} step={0.002} onChange={(v) => patchPost({ grainAmount: v })} />
                    <SliderRow label="19. Cinema Letterbox" description="Optional theatrical widescreen matte bars." value={config.postFx.letterboxAmount} defaultValue={DEFAULT_FUN_POST_FX.letterboxAmount} min={0} max={0.14} step={0.005} onChange={(v) => patchPost({ letterboxAmount: v })} />
                    <button
                      type="button"
                      onClick={() => patchPost({ halfResOptics: !config.postFx.halfResOptics })}
                      className="w-full min-h-[22px] px-2 rounded border border-white/20 bg-[#0d1016] text-[9px] font-semibold flex items-center justify-between text-zinc-200"
                    >
                      <span>Half-Res Optics (Mali-G57 Fast)</span>
                      <span className={config.postFx.halfResOptics ? 'neon-cyan' : 'text-zinc-400'}>
                        {config.postFx.halfResOptics ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. Experimental Frame Pacing (Swappy-inspired) */}
          <section className="space-y-2 bg-[#090b0f]/85 p-2 rounded-lg border border-white/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="metallic-title-plate font-semibold text-[10px] truncate">
                  Experimental Frame Pacing
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => patchPacer({ ...DEFAULT_FUN_FRAME_PACER })}
                  className="min-h-[20px] px-1.5 rounded border border-white/20 bg-[#0d1016] text-zinc-300 text-[9px]"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => patchPacer({ enabled: !config.framePacer.enabled })}
                  className={`min-h-[20px] px-2 rounded text-[9px] font-bold border ${
                    config.framePacer.enabled
                      ? 'border-cyan-400 bg-cyan-400/20 neon-cyan'
                      : 'border-white/20 bg-[#0d1016] text-zinc-400'
                  }`}
                >
                  {config.framePacer.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {config.framePacer.enabled && (
              <div className="space-y-1.5 pt-1 border-t border-white/10">
                <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                  {PACING_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => patchPacer({ mode: m.id })}
                      className={`shrink-0 min-h-[20px] px-2 rounded text-[9px] font-semibold border ${
                        config.framePacer.mode === m.id
                          ? 'border-cyan-400 bg-cyan-400/15 neon-cyan'
                          : 'border-white/15 bg-[#0d1016] text-zinc-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <SliderRow label="1. Target FPS" description="Swappy-style cadence lock target frame rate." value={config.framePacer.targetFps} defaultValue={DEFAULT_FUN_FRAME_PACER.targetFps} min={20} max={120} step={5} unit="fps" onChange={(v) => patchPacer({ targetFps: v })} />
                <SliderRow label="2. Fixed Sim Hz" description="Fixed physics accumulator update rate (decoupled from display jitter)." value={config.framePacer.fixedSimHz} defaultValue={DEFAULT_FUN_FRAME_PACER.fixedSimHz} min={30} max={120} step={5} unit="Hz" onChange={(v) => patchPacer({ fixedSimHz: v })} />
                <SliderRow label="3. Interpolation Blend" description="Smooth visual blend between fixed ticks (1.0 = zero stutter)." value={config.framePacer.interpolationBlend} defaultValue={DEFAULT_FUN_FRAME_PACER.interpolationBlend} min={0} max={1} step={0.05} onChange={(v) => patchPacer({ interpolationBlend: v })} />
                <SliderRow label="4. Delta Smoothing (EMA)" description="Exponential filter smoothing micro-stutter from mobile Chrome rAF drift." value={config.framePacer.deltaSmoothing} defaultValue={DEFAULT_FUN_FRAME_PACER.deltaSmoothing} min={0} max={0.85} step={0.02} onChange={(v) => patchPacer({ deltaSmoothing: v })} />

                <button
                  type="button"
                  onClick={() => toggleAdv('pacer')}
                  className="w-full min-h-[22px] px-2 rounded bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 text-[9.5px] font-semibold flex items-center justify-between"
                >
                  <span>Advanced Pacing (8)</span>
                  {advOpen.pacer ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                </button>

                {advOpen.pacer && (
                  <div className="space-y-1.5 pt-1">
                    <SliderRow label="5. VSync Margin %" description="Early-arrival window preventing 30->20fps double-drop on Android." value={config.framePacer.vsyncMarginPct} defaultValue={DEFAULT_FUN_FRAME_PACER.vsyncMarginPct} min={0.05} max={0.45} step={0.01} onChange={(v) => patchPacer({ vsyncMarginPct: v })} />
                    <SliderRow label="6. Spiral Clamp" description="Maximum delta ms to stop lag-spike spiral of death." value={config.framePacer.spiralClampMs} defaultValue={DEFAULT_FUN_FRAME_PACER.spiralClampMs} min={16} max={120} step={2} unit="ms" onChange={(v) => patchPacer({ spiralClampMs: v })} />
                    <SliderRow label="7. Jitter Outlier Cutoff" description="MAD threshold for rejecting Chrome GC spikes." value={config.framePacer.jitterThresholdMs} defaultValue={DEFAULT_FUN_FRAME_PACER.jitterThresholdMs} min={0.5} max={16} step={0.5} unit="ms" onChange={(v) => patchPacer({ jitterThresholdMs: v })} />
                    <SliderRow label="8. Phase Reset Ratio" description="Cadence drift ratio before cleanly re-anchoring grid phase." value={config.framePacer.phaseResetRatio} defaultValue={DEFAULT_FUN_FRAME_PACER.phaseResetRatio} min={1.1} max={2.5} step={0.05} onChange={(v) => patchPacer({ phaseResetRatio: v })} />
                    <SliderRow label="9. Thermal Guard Budget" description="CPU frame budget triggering Adaptive Drop cooldown." value={config.framePacer.thermalGuardMs} defaultValue={DEFAULT_FUN_FRAME_PACER.thermalGuardMs} min={12} max={40} step={1} unit="ms" onChange={(v) => patchPacer({ thermalGuardMs: v })} />
                    <SliderRow label="10. Recovery Hysteresis" description="Stable frames required before stepping FPS back up." value={config.framePacer.recoveryFrames} defaultValue={DEFAULT_FUN_FRAME_PACER.recoveryFrames} min={4} max={60} step={2} onChange={(v) => patchPacer({ recoveryFrames: v })} />
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => patchPacer({ displayHzSnap: !config.framePacer.displayHzSnap })}
                        className="min-h-[22px] px-2 rounded border border-white/20 bg-[#0d1016] text-[9px] font-semibold flex items-center justify-between text-zinc-200"
                      >
                        <span>Snap Hz</span>
                        <span className={config.framePacer.displayHzSnap ? 'neon-cyan' : 'text-zinc-400'}>
                          {config.framePacer.displayHzSnap ? 'ON' : 'OFF'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchPacer({ outlierRejectEnabled: !config.framePacer.outlierRejectEnabled })}
                        className="min-h-[22px] px-2 rounded border border-white/20 bg-[#0d1016] text-[9px] font-semibold flex items-center justify-between text-zinc-200"
                      >
                        <span>Reject Spike</span>
                        <span className={config.framePacer.outlierRejectEnabled ? 'neon-cyan' : 'text-zinc-400'}>
                          {config.framePacer.outlierRejectEnabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 3. Blender Wiggle 2 (shteeve3d/blender-wiggle-2) */}
          <section className="space-y-2 bg-[#090b0f]/85 p-2 rounded-lg border border-white/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Waves className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="metallic-title-plate font-semibold text-[10px] truncate">
                  Blender Wiggle 2 (GitHub)
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => patchWiggle({ ...DEFAULT_FUN_WIGGLE2, targets: { ...DEFAULT_FUN_WIGGLE2.targets } })}
                  className="min-h-[20px] px-1.5 rounded border border-white/20 bg-[#0d1016] text-zinc-300 text-[9px]"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => patchWiggle({ enabled: !config.wiggle2.enabled })}
                  className={`min-h-[20px] px-2 rounded text-[9px] font-bold border ${
                    config.wiggle2.enabled
                      ? 'border-cyan-400 bg-cyan-400/20 neon-cyan'
                      : 'border-white/20 bg-[#0d1016] text-zinc-400'
                  }`}
                >
                  {config.wiggle2.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {config.wiggle2.enabled && (
              <div className="space-y-1.5 pt-1 border-t border-white/10">
                {renderTargetToggles(config.wiggle2.targets, (t) =>
                  patchWiggle({ targets: { ...config.wiggle2.targets, [t]: !config.wiggle2.targets[t] } })
                )}
                <SliderRow label="1. Blend Weight" description="How strongly Wiggle 2 overrides animated bone tips." value={config.wiggle2.blendWeight} defaultValue={DEFAULT_FUN_WIGGLE2.blendWeight} min={0} max={1} step={0.02} onChange={(v) => patchWiggle({ blendWeight: v })} />
                <SliderRow label="2. Stiffness" description="Spring snap-back strength with Wiggle 2 stability clamp." value={config.wiggle2.stiffness} defaultValue={DEFAULT_FUN_WIGGLE2.stiffness} min={0.02} max={1} step={0.02} onChange={(v) => patchWiggle({ stiffness: v })} />
                <SliderRow label="3. Damping" description="Energy loss controlling how fast wiggle settles." value={config.wiggle2.damping} defaultValue={DEFAULT_FUN_WIGGLE2.damping} min={0.02} max={0.98} step={0.02} onChange={(v) => patchWiggle({ damping: v })} />
                <SliderRow label="4. Gravity Droop" description="Downward sag force acting on wiggling bone chains." value={config.wiggle2.gravity} defaultValue={DEFAULT_FUN_WIGGLE2.gravity} min={-1} max={2} step={0.05} onChange={(v) => patchWiggle({ gravity: v })} />
                <SliderRow label="5. Mass" description="Bone tip weight — higher swings slower with heavier momentum." value={config.wiggle2.mass} defaultValue={DEFAULT_FUN_WIGGLE2.mass} min={0.15} max={5} step={0.05} onChange={(v) => patchWiggle({ mass: v })} />
                <SliderRow label="6. Wind Strength" description="Directional breeze pushing hair, cape & ribbon chains." value={config.wiggle2.windStrength} defaultValue={DEFAULT_FUN_WIGGLE2.windStrength} min={0} max={1.5} step={0.02} rose onChange={(v) => patchWiggle({ windStrength: v })} />

                <button
                  type="button"
                  onClick={() => toggleAdv('wiggle')}
                  className="w-full min-h-[22px] px-2 rounded bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 text-[9.5px] font-semibold flex items-center justify-between"
                >
                  <span>Advanced Wiggle 2 (10)</span>
                  {advOpen.wiggle ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                </button>

                {advOpen.wiggle && (
                  <div className="space-y-1.5 pt-1">
                    <SliderRow label="7. Wind Turbulence" description="Organic gust variation layered on the wind vector." value={config.wiggle2.windTurbulence} defaultValue={DEFAULT_FUN_WIGGLE2.windTurbulence} min={0} max={1} step={0.02} onChange={(v) => patchWiggle({ windTurbulence: v })} />
                    <SliderRow label="8. Wind Speed" description="Speed of gust cycles over time." value={config.wiggle2.windSpeed} defaultValue={DEFAULT_FUN_WIGGLE2.windSpeed} min={0.1} max={4} step={0.05} onChange={(v) => patchWiggle({ windSpeed: v })} />
                    <SliderRow label="9. Wind Angle" description="Horizontal direction of wind in degrees." value={config.wiggle2.windDirectionDeg} defaultValue={DEFAULT_FUN_WIGGLE2.windDirectionDeg} min={-180} max={180} step={5} unit="deg" onChange={(v) => patchWiggle({ windDirectionDeg: v })} />
                    <SliderRow label="10. Chain Iterations" description="Iterative constraint quality steps for stable chains." value={config.wiggle2.chainIterations} defaultValue={DEFAULT_FUN_WIGGLE2.chainIterations} min={1} max={10} step={1} onChange={(v) => patchWiggle({ chainIterations: v })} />
                    <SliderRow label="11. Stretch Allowance" description="Small elastic extension allowed during rapid snaps." value={config.wiggle2.stretch} defaultValue={DEFAULT_FUN_WIGGLE2.stretch} min={0} max={0.35} step={0.01} onChange={(v) => patchWiggle({ stretch: v })} />
                    <SliderRow label="12. Linear Inertia" description="Momentum lag from root movement accelerations." value={config.wiggle2.linearInertia} defaultValue={DEFAULT_FUN_WIGGLE2.linearInertia} min={0} max={1.5} step={0.05} onChange={(v) => patchWiggle({ linearInertia: v })} />
                    <SliderRow label="13. Angular Inertia" description="Softens rapid constraint snap for silkier arcs." value={config.wiggle2.angularInertia} defaultValue={DEFAULT_FUN_WIGGLE2.angularInertia} min={0} max={1.5} step={0.05} onChange={(v) => patchWiggle({ angularInertia: v })} />
                    <SliderRow label="14. Bounce Elasticity" description="Rebound energy during fast direction reversals." value={config.wiggle2.bounce} defaultValue={DEFAULT_FUN_WIGGLE2.bounce} min={0} max={0.9} step={0.02} onChange={(v) => patchWiggle({ bounce: v })} />
                    <SliderRow label="15. Cone Limit" description="Max bend angle preventing bone flipping." value={config.wiggle2.coneLimitDeg} defaultValue={DEFAULT_FUN_WIGGLE2.coneLimitDeg} min={8} max={85} step={1} unit="deg" onChange={(v) => patchWiggle({ coneLimitDeg: v })} />
                    <SliderRow label="16. Air Drag & Pin" description="Ambient air drag resistance on high-speed tips." value={config.wiggle2.airDrag} defaultValue={DEFAULT_FUN_WIGGLE2.airDrag} min={0} max={1} step={0.02} onChange={(v) => patchWiggle({ airDrag: v })} />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 4. Blender Soft Body (softbody.cc) */}
          <section className="space-y-2 bg-[#090b0f]/85 p-2 rounded-lg border border-white/20">
            <div className="flex items-center justify-between gap-2">
              <span className="metallic-title-plate font-semibold text-[10px] truncate">
                Blender Soft Body (softbody.cc)
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => patchSoft({ ...DEFAULT_FUN_SOFT_BODY, targets: { ...DEFAULT_FUN_SOFT_BODY.targets } })}
                  className="min-h-[20px] px-1.5 rounded border border-white/20 bg-[#0d1016] text-zinc-300 text-[9px]"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => patchSoft({ enabled: !config.softBody.enabled })}
                  className={`min-h-[20px] px-2 rounded text-[9px] font-bold border ${
                    config.softBody.enabled
                      ? 'border-cyan-400 bg-cyan-400/20 neon-cyan'
                      : 'border-white/20 bg-[#0d1016] text-zinc-400'
                  }`}
                >
                  {config.softBody.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {config.softBody.enabled && (
              <div className="space-y-1.5 pt-1 border-t border-white/10">
                {renderTargetToggles(config.softBody.targets, (t) =>
                  patchSoft({ targets: { ...config.softBody.targets, [t]: !config.softBody.targets[t] } })
                )}
                <SliderRow label="1. Blend Weight" description="Soft body contribution blended over base animation." value={config.softBody.blendWeight} defaultValue={DEFAULT_FUN_SOFT_BODY.blendWeight} min={0} max={1} step={0.02} onChange={(v) => patchSoft({ blendWeight: v })} />
                <SliderRow label="2. Goal Stiffness" description="Spring pull back toward animated rest goal position." value={config.softBody.goalStiffness} defaultValue={DEFAULT_FUN_SOFT_BODY.goalStiffness} min={0.02} max={1} step={0.02} onChange={(v) => patchSoft({ goalStiffness: v })} />
                <SliderRow label="3. Goal Damping" description="Friction damping suppressing infinite spring wobble." value={config.softBody.goalDamping} defaultValue={DEFAULT_FUN_SOFT_BODY.goalDamping} min={0.02} max={0.98} step={0.02} onChange={(v) => patchSoft({ goalDamping: v })} />
                <SliderRow label="4. Vertex Mass" description="Simulated point mass affecting momentum & inertia." value={config.softBody.mass} defaultValue={DEFAULT_FUN_SOFT_BODY.mass} min={0.15} max={5} step={0.05} onChange={(v) => patchSoft({ mass: v })} />
                <SliderRow label="5. Edge Stiffness" description="Structural link stiffness maintaining true bone length." value={config.softBody.edgeStiffness} defaultValue={DEFAULT_FUN_SOFT_BODY.edgeStiffness} min={0.05} max={1} step={0.02} onChange={(v) => patchSoft({ edgeStiffness: v })} />
                <SliderRow label="6. Edge Bending" description="Bending resistance along multi-bone chains to prevent kinks." value={config.softBody.edgeBending} defaultValue={DEFAULT_FUN_SOFT_BODY.edgeBending} min={0} max={1} step={0.02} onChange={(v) => patchSoft({ edgeBending: v })} />

                <button
                  type="button"
                  onClick={() => toggleAdv('soft')}
                  className="w-full min-h-[22px] px-2 rounded bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 text-[9.5px] font-semibold flex items-center justify-between"
                >
                  <span>Advanced Soft Body (8)</span>
                  {advOpen.soft ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                </button>

                {advOpen.soft && (
                  <div className="space-y-1.5 pt-1">
                    <SliderRow label="7. Goal Friction" description="Extra damping opposing rapid relative goal drift." value={config.softBody.goalFriction} defaultValue={DEFAULT_FUN_SOFT_BODY.goalFriction} min={0} max={1} step={0.02} onChange={(v) => patchSoft({ goalFriction: v })} />
                    <SliderRow label="8. Aero Drag" description="Air resistance slowing fast whipping motion." value={config.softBody.aeroDrag} defaultValue={DEFAULT_FUN_SOFT_BODY.aeroDrag} min={0} max={1} step={0.02} onChange={(v) => patchSoft({ aeroDrag: v })} />
                    <SliderRow label="9. Gravity" description="Downward weight vector acting on soft vertices." value={config.softBody.gravity} defaultValue={DEFAULT_FUN_SOFT_BODY.gravity} min={-1} max={2} step={0.05} onChange={(v) => patchSoft({ gravity: v })} />
                    <SliderRow label="10. Push/Pull Bias" description="Asymmetric upward vs downward spring stiffness." value={config.softBody.pushPullBias} defaultValue={DEFAULT_FUN_SOFT_BODY.pushPullBias} min={-0.5} max={0.5} step={0.02} onChange={(v) => patchSoft({ pushPullBias: v })} />
                    <SliderRow label="11. Solver Substeps" description="Internal substeps per frame for rock-solid convergence." value={config.softBody.solverSubsteps} defaultValue={DEFAULT_FUN_SOFT_BODY.solverSubsteps} min={1} max={5} step={1} onChange={(v) => patchSoft({ solverSubsteps: v })} />
                    <SliderRow label="12. Velocity Limit" description="Caps peak vertex speed to stop tearing/explosions." value={config.softBody.velocityLimit} defaultValue={DEFAULT_FUN_SOFT_BODY.velocityLimit} min={1} max={16} step={0.5} onChange={(v) => patchSoft({ velocityLimit: v })} />
                    <SliderRow label="13. Settle Threshold" description="Deadzone silencing microscopic idle jitter." value={config.softBody.settleThreshold} defaultValue={DEFAULT_FUN_SOFT_BODY.settleThreshold} min={0} max={0.02} step={0.001} onChange={(v) => patchSoft({ settleThreshold: v })} />
                    <SliderRow label="14. Chain Coherence" description="Smooth parent-to-child bending alignment coupling." value={config.softBody.chainCoherence} defaultValue={DEFAULT_FUN_SOFT_BODY.chainCoherence} min={0} max={1} step={0.02} onChange={(v) => patchSoft({ chainCoherence: v })} />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 5. Rigid Body Impulse Solver (XPBD / Bullet-style) */}
          <section className="space-y-2 bg-[#090b0f]/85 p-2 rounded-lg border border-white/20">
            <div className="flex items-center justify-between gap-2">
              <span className="metallic-title-plate font-semibold text-[10px] truncate">
                Rigid Body Impulse (XPBD)
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => patchRigid({ ...DEFAULT_FUN_RIGID_BODY, targets: { ...DEFAULT_FUN_RIGID_BODY.targets } })}
                  className="min-h-[20px] px-1.5 rounded border border-white/20 bg-[#0d1016] text-zinc-300 text-[9px]"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => patchRigid({ enabled: !config.rigidBody.enabled })}
                  className={`min-h-[20px] px-2 rounded text-[9px] font-bold border ${
                    config.rigidBody.enabled
                      ? 'border-cyan-400 bg-cyan-400/20 neon-cyan'
                      : 'border-white/20 bg-[#0d1016] text-zinc-400'
                  }`}
                >
                  {config.rigidBody.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {config.rigidBody.enabled && (
              <div className="space-y-1.5 pt-1 border-t border-white/10">
                {renderTargetToggles(config.rigidBody.targets, (t) =>
                  patchRigid({ targets: { ...config.rigidBody.targets, [t]: !config.rigidBody.targets[t] } })
                )}
                <SliderRow label="1. Blend Weight" description="Rigid body impulse influence over bone orientation." value={config.rigidBody.blendWeight} defaultValue={DEFAULT_FUN_RIGID_BODY.blendWeight} min={0} max={1} step={0.02} onChange={(v) => patchRigid({ blendWeight: v })} />
                <SliderRow label="2. Linear Damping" description="Translational energy decay for smooth settling." value={config.rigidBody.linearDamping} defaultValue={DEFAULT_FUN_RIGID_BODY.linearDamping} min={0.02} max={0.98} step={0.02} onChange={(v) => patchRigid({ linearDamping: v })} />
                <SliderRow label="3. Angular Damping" description="Rotational torque decay controlling swing stop speed." value={config.rigidBody.angularDamping} defaultValue={DEFAULT_FUN_RIGID_BODY.angularDamping} min={0.02} max={0.98} step={0.02} onChange={(v) => patchRigid({ angularDamping: v })} />
                <SliderRow label="4. Gravity Scale" description="Gravitational pull acting on rigid link bodies." value={config.rigidBody.gravityScale} defaultValue={DEFAULT_FUN_RIGID_BODY.gravityScale} min={-1} max={2} step={0.05} onChange={(v) => patchRigid({ gravityScale: v })} />
                <SliderRow label="5. Restitution (Bounce)" description="Bounce energy on floor contact collision." value={config.rigidBody.restitution} defaultValue={DEFAULT_FUN_RIGID_BODY.restitution} min={0} max={0.95} step={0.02} onChange={(v) => patchRigid({ restitution: v })} />
                <SliderRow label="6. Friction" description="Surface slide damping during contact." value={config.rigidBody.friction} defaultValue={DEFAULT_FUN_RIGID_BODY.friction} min={0} max={1} step={0.02} onChange={(v) => patchRigid({ friction: v })} />

                <button
                  type="button"
                  onClick={() => toggleAdv('rigid')}
                  className="w-full min-h-[22px] px-2 rounded bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 text-[9.5px] font-semibold flex items-center justify-between"
                >
                  <span>Advanced Rigid Body (8)</span>
                  {advOpen.rigid ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                </button>

                {advOpen.rigid && (
                  <div className="space-y-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => patchRigid({ floorContactEnabled: !config.rigidBody.floorContactEnabled })}
                      className="w-full min-h-[22px] px-2 rounded border border-white/20 bg-[#0d1016] text-[9px] font-semibold flex items-center justify-between text-zinc-200"
                    >
                      <span>Floor Contact Plane</span>
                      <span className={config.rigidBody.floorContactEnabled ? 'neon-cyan' : 'text-zinc-400'}>
                        {config.rigidBody.floorContactEnabled ? 'ON' : 'OFF'}
                      </span>
                    </button>
                    <SliderRow label="7. Floor Margin" description="Contact collision clearance above the stage floor." value={config.rigidBody.floorMargin} defaultValue={DEFAULT_FUN_RIGID_BODY.floorMargin} min={0} max={0.25} step={0.01} unit="m" onChange={(v) => patchRigid({ floorMargin: v })} />
                    <SliderRow label="8. Twist Constraint" description="Angular spring stiffness limiting extreme twist." value={config.rigidBody.twistConstraint} defaultValue={DEFAULT_FUN_RIGID_BODY.twistConstraint} min={0} max={1} step={0.02} onChange={(v) => patchRigid({ twistConstraint: v })} />
                    <SliderRow label="9. Impulse Sensitivity" description="Torque multiplier converting motion into rigid spin." value={config.rigidBody.impulseSensitivity} defaultValue={DEFAULT_FUN_RIGID_BODY.impulseSensitivity} min={0} max={2} step={0.05} onChange={(v) => patchRigid({ impulseSensitivity: v })} />
                    <SliderRow label="10. Inertia Scale" description="Rotational inertia tensor scaling angular weight." value={config.rigidBody.inertiaScale} defaultValue={DEFAULT_FUN_RIGID_BODY.inertiaScale} min={0.2} max={4} step={0.05} onChange={(v) => patchRigid({ inertiaScale: v })} />
                    <SliderRow label="11. Max Linear Vel" description="Caps linear velocity to guarantee mobile stability." value={config.rigidBody.maxLinearVel} defaultValue={DEFAULT_FUN_RIGID_BODY.maxLinearVel} min={0.5} max={16} step={0.5} onChange={(v) => patchRigid({ maxLinearVel: v })} />
                    <SliderRow label="12. Max Angular Vel" description="Caps angular velocity preventing sudden flip-out." value={config.rigidBody.maxAngularVel} defaultValue={DEFAULT_FUN_RIGID_BODY.maxAngularVel} min={0.5} max={16} step={0.5} onChange={(v) => patchRigid({ maxAngularVel: v })} />
                    <SliderRow label="13. Solver Iterations" description="XPBD constraint iterations per frame." value={config.rigidBody.solverIterations} defaultValue={DEFAULT_FUN_RIGID_BODY.solverIterations} min={1} max={8} step={1} onChange={(v) => patchRigid({ solverIterations: v })} />
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }
);
