import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  AbLoopConfig,
  AbSnapMode,
  DEFAULT_AB_LOOP_CONFIG,
  snapAbTime,
} from '../../mmd/AbTimelineLoop';
import { SliderRow } from './SliderRow';

function formatPreciseTime(sec: number): string {
  const s = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem.toFixed(2)}`;
}

/**
 * Mobile-safe press-and-hold frame stepping hook.
 * Fires once on pointerdown, then repeats after `delayMs` at `rateHz`.
 * Guaranteed cleanup on pointerup, pointercancel, pointerleave, blur, and unmount.
 */
export function useHoldToStep(
  onStep: (deltaFrames: number) => void,
  options?: { delayMs?: number; rateHz?: number; stepFrames?: number }
) {
  const delayMs = Math.max(140, Math.min(800, options?.delayMs ?? 280));
  const rateHz = Math.max(3, Math.min(30, options?.rateHz ?? 12));
  const stepFrames = Math.max(1, Math.min(15, Math.round(options?.stepFrames ?? 1)));

  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;
  const delayTimerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const activeDirRef = useRef<number>(0);

  const stop = useCallback(() => {
    if (delayTimerRef.current !== null) {
      window.clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    activeDirRef.current = 0;
  }, []);

  const start = useCallback(
    (dir: -1 | 1) => {
      stop();
      activeDirRef.current = dir;
      onStepRef.current(dir * 1);
      delayTimerRef.current = window.setTimeout(() => {
        if (activeDirRef.current !== dir) return;
        const periodMs = Math.max(30, Math.round(1000 / rateHz));
        intervalRef.current = window.setInterval(() => {
          onStepRef.current(dir * stepFrames);
        }, periodMs);
      }, delayMs);
    },
    [delayMs, rateHz, stepFrames, stop]
  );

  useEffect(() => {
    const onBlur = () => stop();
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
      stop();
    };
  }, [stop]);

  return {
    startStep: start,
    stopStep: stop,
  };
}

export interface AbLoopControlsProps {
  config: AbLoopConfig;
  durationSec: number;
  getCurrentTime: () => number;
  onChange: (next: AbLoopConfig) => void;
  onReset: () => void;
  onSeek: (timeSec: number) => void;
}

const SNAP_OPTIONS: { id: AbSnapMode; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'frame', label: '1f' },
  { id: 'quarter_sec', label: '0.25s' },
  { id: 'half_sec', label: '0.5s' },
  { id: 'one_sec', label: '1s' },
];

export const AbLoopControls: React.FC<AbLoopControlsProps> = React.memo(
  ({ config, durationSec, getCurrentTime, onChange, onReset, onSeek }) => {
    const [showAdvanced, setShowAdvanced] = useState(false);
    const dur = Math.max(0.1, Number.isFinite(durationSec) ? durationSec : 8);

    const patch = useCallback(
      <K extends keyof AbLoopConfig>(key: K, val: AbLoopConfig[K]) => {
        onChange({ ...config, [key]: val });
      },
      [config, onChange]
    );

    const setFromNow = useCallback(
      (which: 'A' | 'B') => {
        const now = snapAbTime(getCurrentTime(), config.snapMode, dur);
        const minSpan = Math.min(dur, Math.max(0.1, config.minSpanSec));
        if (which === 'A') {
          const nextA = Math.max(0, Math.min(dur - minSpan, now));
          const nextB = config.pointB > nextA + minSpan ? Math.min(dur, config.pointB) : Math.min(dur, nextA + Math.max(minSpan, 1));
          onChange({ ...config, pointA: nextA, pointB: nextB });
        } else {
          const nextB = Math.max(minSpan, Math.min(dur, now));
          const nextA = config.pointA < nextB - minSpan ? Math.max(0, config.pointA) : Math.max(0, nextB - Math.max(minSpan, 1));
          onChange({ ...config, pointA: nextA, pointB: nextB });
        }
      },
      [config, dur, getCurrentTime, onChange]
    );

    const nudge = useCallback(
      (which: 'A' | 'B', dir: -1 | 1) => {
        const minSpan = Math.min(dur, Math.max(0.1, config.minSpanSec));
        const delta = dir * config.nudgeStepSec;
        if (which === 'A') {
          const nextA = Math.max(0, Math.min(config.pointB - minSpan, config.pointA + delta));
          onChange({ ...config, pointA: Number(nextA.toFixed(3)) });
        } else {
          const nextB = Math.max(config.pointA + minSpan, Math.min(dur, config.pointB + delta));
          onChange({ ...config, pointB: Number(nextB.toFixed(3)) });
        }
      },
      [config, dur, onChange]
    );

    return (
      <div className="mt-1.5 pt-2 pb-1 px-2 rounded-lg bg-[#050507]/85 border border-white/[0.1] space-y-2">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <SlidersHorizontal className="w-3 h-3 neon-cyan shrink-0" />
            <span className="text-[10px] font-semibold text-white whitespace-nowrap">
              A–B Loop &amp; Stepper
            </span>
            <span className="text-[9px] font-mono-tabular text-zinc-400 truncate">
              {formatPreciseTime(config.pointA)} → {formatPreciseTime(Math.min(dur, config.pointB))}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                const nextEnabled = !config.enabled;
                onChange({ ...config, enabled: nextEnabled });
                if (nextEnabled && config.autoSeekToAOnEnable) {
                  onSeek(config.pointA);
                }
              }}
              className={`min-h-[22px] px-2 rounded text-[9px] font-semibold border border-transparent transition-colors ${
                config.enabled ? 'neon-btn-active' : 'bg-white/[0.06] text-zinc-400 hover:text-white'
              }`}
            >
              {config.enabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={onReset}
              title="Reset A-B loop settings"
              aria-label="Reset A-B loop settings"
              className="min-h-[22px] px-1.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 flex items-center"
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>

        {/* Quick A / B Capture & Nudge */}
        <div className="grid grid-cols-2 gap-1.5">
          <div className="flex items-center gap-1 bg-white/[0.03] rounded px-1.5 py-1 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setFromNow('A')}
              className="min-h-[22px] px-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 neon-cyan text-[9px] font-bold shrink-0"
              title="Set point A to current playhead"
            >
              Set A
            </button>
            <button
              type="button"
              onClick={() => nudge('A', -1)}
              className="min-h-[22px] px-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-[9px]"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => onSeek(config.pointA)}
              className="flex-1 text-center font-mono-tabular text-[9px] text-zinc-200 hover:text-white truncate"
              title="Jump to A"
            >
              {formatPreciseTime(config.pointA)}
            </button>
            <button
              type="button"
              onClick={() => nudge('A', 1)}
              className="min-h-[22px] px-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-[9px]"
            >
              +
            </button>
          </div>

          <div className="flex items-center gap-1 bg-white/[0.03] rounded px-1.5 py-1 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setFromNow('B')}
              className="min-h-[22px] px-1.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[9px] font-bold shrink-0"
              title="Set point B to current playhead"
            >
              Set B
            </button>
            <button
              type="button"
              onClick={() => nudge('B', -1)}
              className="min-h-[22px] px-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-[9px]"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => onSeek(Math.min(dur, config.pointB))}
              className="flex-1 text-center font-mono-tabular text-[9px] text-zinc-200 hover:text-white truncate"
              title="Jump to B"
            >
              {formatPreciseTime(Math.min(dur, config.pointB))}
            </button>
            <button
              type="button"
              onClick={() => nudge('B', 1)}
              className="min-h-[22px] px-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-[9px]"
            >
              +
            </button>
          </div>
        </div>

        {/* Basic Controls (6 properties) */}
        <div className="space-y-1.5">
          <SliderRow
            label="Point A"
            value={Math.min(dur, config.pointA)}
            min={0}
            max={Math.max(0.2, dur - 0.1)}
            step={0.01}
            unit="s"
            defaultValue={DEFAULT_AB_LOOP_CONFIG.pointA}
            onChange={(v) => {
              const minSpan = Math.min(dur, config.minSpanSec);
              const nextA = Math.min(v, dur - minSpan);
              const nextB = config.pointB > nextA + minSpan ? config.pointB : Math.min(dur, nextA + minSpan);
              onChange({ ...config, pointA: nextA, pointB: nextB });
            }}
          />
          <SliderRow
            label="Point B"
            value={Math.min(dur, config.pointB)}
            min={Math.min(dur, 0.1)}
            max={dur}
            step={0.01}
            unit="s"
            defaultValue={Math.min(dur, DEFAULT_AB_LOOP_CONFIG.pointB)}
            onChange={(v) => {
              const minSpan = Math.min(dur, config.minSpanSec);
              const nextB = Math.max(v, minSpan);
              const nextA = config.pointA < nextB - minSpan ? config.pointA : Math.max(0, nextB - minSpan);
              onChange({ ...config, pointA: nextA, pointB: nextB });
            }}
          />
          <SliderRow
            label={config.playbackRateOverride <= 0 ? 'Loop Speed (0 = Global)' : 'Loop Speed Override'}
            value={config.playbackRateOverride}
            min={0}
            max={2}
            step={0.05}
            unit="x"
            defaultValue={0}
            onChange={(v) => patch('playbackRateOverride', v > 0 && v < 0.25 ? 0.25 : v)}
          />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[10px] text-zinc-300">Snap Mode</span>
            <div className="flex items-center gap-0.5">
              {SNAP_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => patch('snapMode', opt.id)}
                  className={`min-h-[20px] px-1.5 rounded text-[9px] font-mono-tabular transition-colors ${
                    config.snapMode === opt.id
                      ? 'bg-cyan-500/25 neon-cyan font-semibold'
                      : 'bg-white/[0.04] text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <SliderRow
            label="Hold Repeat Delay"
            value={config.holdRepeatDelayMs}
            min={140}
            max={800}
            step={20}
            unit="ms"
            defaultValue={DEFAULT_AB_LOOP_CONFIG.holdRepeatDelayMs}
            onChange={(v) => patch('holdRepeatDelayMs', Math.round(v))}
          />
        </div>

        {/* Advanced Accordion (10 additional properties -> 16 total) */}
        <button
          type="button"
          onClick={() => setShowAdvanced((s) => !s)}
          className="w-full min-h-[24px] px-2 rounded bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-[9.5px] font-semibold text-zinc-300"
        >
          <span>Advanced Timing &amp; Stepper (10)</span>
          {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {showAdvanced && (
          <div className="space-y-1.5 pt-1 border-t border-white/[0.07]">
            <SliderRow
              label="Hold Repeat Rate"
              value={config.holdRepeatRateHz}
              min={3}
              max={30}
              step={1}
              unit=" Hz"
              defaultValue={DEFAULT_AB_LOOP_CONFIG.holdRepeatRateHz}
              onChange={(v) => patch('holdRepeatRateHz', Math.round(v))}
            />
            <SliderRow
              label="Hold Step Size"
              value={config.holdStepFrames}
              min={1}
              max={15}
              step={1}
              unit="f"
              defaultValue={DEFAULT_AB_LOOP_CONFIG.holdStepFrames}
              onChange={(v) => patch('holdStepFrames', Math.round(v))}
            />
            <SliderRow
              label="Loop Crossfade"
              value={config.loopCrossfadeSec}
              min={0}
              max={0.5}
              step={0.01}
              unit="s"
              defaultValue={DEFAULT_AB_LOOP_CONFIG.loopCrossfadeSec}
              onChange={(v) => patch('loopCrossfadeSec', v)}
            />
            <SliderRow
              label="Min Span Guard"
              value={config.minSpanSec}
              min={0.1}
              max={5}
              step={0.05}
              unit="s"
              defaultValue={DEFAULT_AB_LOOP_CONFIG.minSpanSec}
              onChange={(v) => patch('minSpanSec', v)}
            />
            <SliderRow
              label="Edge Padding"
              value={config.edgePaddingFrames}
              min={0}
              max={30}
              step={1}
              unit="f"
              defaultValue={DEFAULT_AB_LOOP_CONFIG.edgePaddingFrames}
              onChange={(v) => patch('edgePaddingFrames', Math.round(v))}
            />
            <SliderRow
              label="Nudge Step"
              value={config.nudgeStepSec}
              min={0.033}
              max={2}
              step={0.01}
              unit="s"
              defaultValue={DEFAULT_AB_LOOP_CONFIG.nudgeStepSec}
              onChange={(v) => patch('nudgeStepSec', v)}
            />

            <div className="grid grid-cols-2 gap-1 pt-0.5">
              <button
                type="button"
                onClick={() => patch('pingPongMode', !config.pingPongMode)}
                className={`min-h-[24px] px-2 rounded text-[9px] font-semibold transition-colors ${
                  config.pingPongMode
                    ? 'bg-cyan-500/20 neon-cyan'
                    : 'bg-white/[0.04] text-zinc-400 hover:text-white'
                }`}
              >
                Ping-Pong: {config.pingPongMode ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => patch('resetPhysicsOnLoop', !config.resetPhysicsOnLoop)}
                className={`min-h-[24px] px-2 rounded text-[9px] font-semibold transition-colors ${
                  config.resetPhysicsOnLoop
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-white/[0.04] text-zinc-400 hover:text-white'
                }`}
              >
                Reset Phys: {config.resetPhysicsOnLoop ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => patch('autoSeekToAOnEnable', !config.autoSeekToAOnEnable)}
                className={`min-h-[24px] px-2 rounded text-[9px] font-semibold transition-colors ${
                  config.autoSeekToAOnEnable
                    ? 'bg-cyan-500/20 neon-cyan'
                    : 'bg-white/[0.04] text-zinc-400 hover:text-white'
                }`}
              >
                Seek A on Enable: {config.autoSeekToAOnEnable ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => patch('showMarkersOnFreeView', !config.showMarkersOnFreeView)}
                className={`min-h-[24px] px-2 rounded text-[9px] font-semibold transition-colors ${
                  config.showMarkersOnFreeView
                    ? 'bg-cyan-500/20 neon-cyan'
                    : 'bg-white/[0.04] text-zinc-400 hover:text-white'
                }`}
              >
                Free View Pins: {config.showMarkersOnFreeView ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
);
