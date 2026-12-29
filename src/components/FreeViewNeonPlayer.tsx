import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { FreeViewPlayerConfig } from '../types';
import { AbLoopConfig, snapAbTime } from '../mmd/AbTimelineLoop';
import { useHoldToStep } from './dock/AbLoopControls';

export function formatFreePlayerTime(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function parseDisplayTime(text: string | null | undefined): number | null {
  if (!text) return null;
  const parts = text.trim().split(':');
  if (parts.length !== 2) return null;
  const m = Number(parts[0]);
  const s = Number(parts[1]);
  if (!Number.isFinite(m) || !Number.isFinite(s)) return null;
  return Math.max(0, m * 60 + s);
}

function hexToRgbTuple(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = (hex || '').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return fallback;
}

const SPEED_STEPS = [0.25, 0.5, 1, 1.5, 2];

export interface FreeViewNeonPlayerProps {
  config: FreeViewPlayerConfig;
  isPlaying: boolean;
  loopPlayback?: boolean;
  playbackSpeed?: number;
  onTogglePlay: () => void;
  onStepFrame?: (deltaFrames: number) => void;
  onToggleLoop?: () => void;
  onSpeedChange?: (speed: number) => void;
  onSeek: (time: number) => void;
  onUpdatePosition: (posX: number, posY: number) => void;
  timeRef: React.RefObject<HTMLSpanElement | null>;
  durationRef: React.RefObject<HTMLSpanElement | null>;
  fillRef: React.RefObject<HTMLDivElement | null>;
  glowFillRef: React.RefObject<HTMLDivElement | null>;
  dotWrapperRef: React.RefObject<HTMLDivElement | null>;
  durationSecRef: React.RefObject<number>;
  initialTime?: number;
  initialDuration?: number;
  abLoopConfig?: AbLoopConfig;
  onAbLoopChange?: (next: AbLoopConfig) => void;
}

/**
 * Clean Minimal Free-View Timeline: `0:20 -----•------ 4:20`
 * Preserves the signature borderless glowing neon line & flowing light beams
 * while adding unobtrusive Quality-of-Life controls (hover preview, remaining time,
 * double-tap jump -5s/+5s or -1f/+1f, and expandable mini control tray).
 */
export const FreeViewNeonPlayer: React.FC<FreeViewNeonPlayerProps> = React.memo(
  ({
    config,
    isPlaying,
    loopPlayback = false,
    playbackSpeed = 1,
    onTogglePlay,
    onStepFrame,
    onToggleLoop,
    onSpeedChange,
    onSeek,
    onUpdatePosition,
    timeRef,
    durationRef,
    fillRef,
    glowFillRef,
    dotWrapperRef,
    durationSecRef,
    initialTime = 0,
    initialDuration = 8,
    abLoopConfig,
    onAbLoopChange,
  }) => {
    const rootRef = useRef<HTMLDivElement>(null);
    const trackHitRef = useRef<HTMLDivElement>(null);
    const [scrubTooltip, setScrubTooltip] = useState<{ pct: number; timeSec: number; isDrag: boolean } | null>(null);
    const [isScrubbing, setIsScrubbing] = useState(false);
    const [isTrackHovered, setIsTrackHovered] = useState(false);
    const [showRemaining, setShowRemaining] = useState(false);
    const [remainingText, setRemainingText] = useState<string>('');
    const [qolOpen, setQolOpen] = useState(false);
    const [jumpFlash, setJumpFlash] = useState<string | null>(null);

    const flashTimerRef = useRef<number | null>(null);
    const lastLeftTapRef = useRef<number>(0);
    const lastRightTapRef = useRef<number>(0);

    const dragSessionRef = useRef<{
      pointerId: number;
      startClientX: number;
      startClientY: number;
      originPctX: number;
      originPctY: number;
      lastPctX: number;
      lastPctY: number;
      moved: boolean;
    } | null>(null);

    const seekSessionRef = useRef<{ pointerId: number } | null>(null);

    const onUpdatePosRef = useRef(onUpdatePosition);
    onUpdatePosRef.current = onUpdatePosition;
    const onSeekRef = useRef(onSeek);
    onSeekRef.current = onSeek;

    const showFlash = useCallback((label: string) => {
      setJumpFlash(label);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        setJumpFlash(null);
        flashTimerRef.current = null;
      }, 650);
    }, []);

    useEffect(() => {
      return () => {
        if (flashTimerRef.current !== null) {
          window.clearTimeout(flashTimerRef.current);
        }
      };
    }, []);

    const getCurrentTimeSec = useCallback(() => {
      const parsed = parseDisplayTime(timeRef.current?.textContent);
      return parsed !== null ? parsed : initialTime;
    }, [initialTime, timeRef]);

    const jumpBySeconds = useCallback(
      (deltaSec: number) => {
        const dur = Math.max(0.1, durationSecRef.current || initialDuration || 8);
        const cur = getCurrentTimeSec();
        const next = Math.max(0, Math.min(dur, cur + deltaSec));
        const ratio = next / dur;
        const fillShift = `translate3d(${((ratio - 1) * 100).toFixed(3)}%, 0, 0)`;
        const dotShift = `translate3d(${(ratio * 100).toFixed(3)}%, 0, 0)`;
        if (fillRef.current) fillRef.current.style.transform = fillShift;
        if (glowFillRef.current) glowFillRef.current.style.transform = fillShift;
        if (dotWrapperRef.current) dotWrapperRef.current.style.transform = dotShift;
        if (timeRef.current) timeRef.current.textContent = formatFreePlayerTime(next);
        onSeekRef.current(next);
        showFlash(deltaSec > 0 ? `+${deltaSec}s` : `${deltaSec}s`);
      },
      [dotWrapperRef, durationSecRef, fillRef, getCurrentTimeSec, glowFillRef, initialDuration, showFlash, timeRef]
    );

    const stepFrameWithFlash = useCallback(
      (deltaFrames: number) => {
        if (onStepFrame) {
          onStepFrame(deltaFrames);
          showFlash(deltaFrames > 0 ? `+${deltaFrames}f` : `${deltaFrames}f`);
        } else {
          jumpBySeconds(deltaFrames / 30);
        }
      },
      [jumpBySeconds, onStepFrame, showFlash]
    );

    const { startStep, stopStep } = useHoldToStep(stepFrameWithFlash, {
      delayMs: abLoopConfig?.holdRepeatDelayMs,
      rateHz: abLoopConfig?.holdRepeatRateHz,
      stepFrames: abLoopConfig?.holdStepFrames,
    });

    const handleSetAbMarker = useCallback(
      (which: 'A' | 'B') => {
        if (!abLoopConfig || !onAbLoopChange) return;
        const dur = Math.max(0.1, durationSecRef.current || initialDuration || 8);
        const now = snapAbTime(getCurrentTimeSec(), abLoopConfig.snapMode, dur);
        const minSpan = Math.min(dur, Math.max(0.1, abLoopConfig.minSpanSec));
        if (which === 'A') {
          const nextA = Math.max(0, Math.min(dur - minSpan, now));
          const nextB =
            abLoopConfig.pointB > nextA + minSpan
              ? Math.min(dur, abLoopConfig.pointB)
              : Math.min(dur, nextA + Math.max(minSpan, 1));
          onAbLoopChange({ ...abLoopConfig, pointA: nextA, pointB: nextB });
          showFlash(`A ${formatFreePlayerTime(nextA)}`);
        } else {
          const nextB = Math.max(minSpan, Math.min(dur, now));
          const nextA =
            abLoopConfig.pointA < nextB - minSpan
              ? Math.max(0, abLoopConfig.pointA)
              : Math.max(0, nextB - Math.max(minSpan, 1));
          onAbLoopChange({ ...abLoopConfig, pointA: nextA, pointB: nextB });
          showFlash(`B ${formatFreePlayerTime(nextB)}`);
        }
      },
      [abLoopConfig, durationSecRef, getCurrentTimeSec, initialDuration, onAbLoopChange, showFlash]
    );

    const handleToggleAbLoop = useCallback(() => {
      if (!abLoopConfig || !onAbLoopChange) return;
      const nextEnabled = !abLoopConfig.enabled;
      onAbLoopChange({ ...abLoopConfig, enabled: nextEnabled });
      showFlash(nextEnabled ? 'A–B ON' : 'A–B OFF');
      if (nextEnabled && abLoopConfig.autoSeekToAOnEnable) {
        onSeekRef.current(abLoopConfig.pointA);
      }
    }, [abLoopConfig, onAbLoopChange, showFlash]);

    const cycleSpeed = useCallback(() => {
      if (!onSpeedChange) return;
      const idx = SPEED_STEPS.indexOf(playbackSpeed);
      const next = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
      onSpeedChange(next);
      showFlash(`${next}x`);
    }, [onSpeedChange, playbackSpeed, showFlash]);

    // Sync remaining time readout smoothly when toggled on (zero 60fps React re-renders)
    useEffect(() => {
      if (!showRemaining) return;
      const refresh = () => {
        const dur = Math.max(0, durationSecRef.current || initialDuration || 0);
        const cur = getCurrentTimeSec();
        setRemainingText(`-${formatFreePlayerTime(Math.max(0, dur - cur))}`);
      };
      refresh();
      const id = window.setInterval(refresh, 250);
      return () => window.clearInterval(id);
    }, [durationSecRef, getCurrentTimeSec, initialDuration, showRemaining]);

    // Sync initial ratio cleanly on mount using translate3d (never scaleX, preventing flattened pill edges)
    useEffect(() => {
      const dur = Math.max(0.1, durationSecRef.current || initialDuration || 8);
      const ratio = Math.max(0, Math.min(1, initialTime / dur));
      const fillShift = `translate3d(${((ratio - 1) * 100).toFixed(3)}%, 0, 0)`;
      const dotShift = `translate3d(${(ratio * 100).toFixed(3)}%, 0, 0)`;
      if (fillRef.current) fillRef.current.style.transform = fillShift;
      if (glowFillRef.current) glowFillRef.current.style.transform = fillShift;
      if (dotWrapperRef.current) dotWrapperRef.current.style.transform = dotShift;
    }, [dotWrapperRef, durationSecRef, fillRef, glowFillRef, initialDuration, initialTime]);

    const handleMoveStart = useCallback(
      (e: React.PointerEvent<HTMLElement>) => {
        if (!config.draggable) return;
        const target = e.target as HTMLElement | null;
        if (target && target.closest('[data-player-seek="true"], [data-player-qol="true"], button')) return;

        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }

        dragSessionRef.current = {
          pointerId: e.pointerId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          originPctX: config.posX,
          originPctY: config.posY,
          lastPctX: config.posX,
          lastPctY: config.posY,
          moved: false,
        };
      },
      [config.draggable, config.posX, config.posY]
    );

    const handleMoveDrag = useCallback((e: React.PointerEvent<HTMLElement>) => {
      const s = dragSessionRef.current;
      if (!s || s.pointerId !== e.pointerId) return;
      const dx = e.clientX - s.startClientX;
      const dy = e.clientY - s.startClientY;
      if (!s.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      s.moved = true;

      const vw = Math.max(240, window.innerWidth || 412);
      const vh = Math.max(320, window.innerHeight || 915);
      const nextX = Math.max(8, Math.min(92, s.originPctX + (dx / vw) * 100));
      const nextY = Math.max(6, Math.min(94, s.originPctY + (dy / vh) * 100));
      s.lastPctX = nextX;
      s.lastPctY = nextY;

      if (rootRef.current) {
        rootRef.current.style.left = `${nextX.toFixed(2)}%`;
        rootRef.current.style.top = `${nextY.toFixed(2)}%`;
      }
    }, []);

    const handleMoveEnd = useCallback((e: React.PointerEvent<HTMLElement>) => {
      const s = dragSessionRef.current;
      if (!s || s.pointerId !== e.pointerId) return;
      dragSessionRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      if (s.moved) {
        onUpdatePosRef.current(
          Number(s.lastPctX.toFixed(1)),
          Number(s.lastPctY.toFixed(1))
        );
      }
    }, []);

    const handleLeftTimeClick = useCallback(() => {
      if (dragSessionRef.current?.moved) return;
      const now = Date.now();
      if (now - lastLeftTapRef.current < 300) {
        lastLeftTapRef.current = 0;
        if (isPlaying) jumpBySeconds(-5);
        else stepFrameWithFlash(-1);
        return;
      }
      lastLeftTapRef.current = now;
    }, [isPlaying, jumpBySeconds, stepFrameWithFlash]);

    const handleRightTimeClick = useCallback(() => {
      if (dragSessionRef.current?.moved) return;
      const now = Date.now();
      if (now - lastRightTapRef.current < 300) {
        lastRightTapRef.current = 0;
        if (isPlaying) jumpBySeconds(5);
        else stepFrameWithFlash(1);
        return;
      }
      lastRightTapRef.current = now;
      setShowRemaining((v) => !v);
    }, [isPlaying, jumpBySeconds, stepFrameWithFlash]);

    const scrubFromClientX = useCallback(
      (clientX: number, commit: boolean) => {
        const track = trackHitRef.current;
        if (!track) return;
        const rect = track.getBoundingClientRect();
        if (rect.width <= 1) return;
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const dur = Math.max(0.1, durationSecRef.current || 8);
        const nextTime = ratio * dur;
        setScrubTooltip({ pct: ratio * 100, timeSec: nextTime, isDrag: commit });
        if (!commit) return;

        const fillShift = `translate3d(${((ratio - 1) * 100).toFixed(3)}%, 0, 0)`;
        const dotShift = `translate3d(${(ratio * 100).toFixed(3)}%, 0, 0)`;
        if (fillRef.current) fillRef.current.style.transform = fillShift;
        if (glowFillRef.current) glowFillRef.current.style.transform = fillShift;
        if (dotWrapperRef.current) dotWrapperRef.current.style.transform = dotShift;
        if (timeRef.current) timeRef.current.textContent = formatFreePlayerTime(nextTime);
        if (showRemaining) {
          setRemainingText(`-${formatFreePlayerTime(Math.max(0, dur - nextTime))}`);
        }
        onSeekRef.current(nextTime);
      },
      [dotWrapperRef, durationSecRef, fillRef, glowFillRef, showRemaining, timeRef]
    );

    const handleSeekDown = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (!config.interactiveSeek) return;
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        seekSessionRef.current = { pointerId: e.pointerId };
        setIsScrubbing(true);
        scrubFromClientX(e.clientX, true);
      },
      [config.interactiveSeek, scrubFromClientX]
    );

    const handleSeekMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const s = seekSessionRef.current;
        if (s && s.pointerId === e.pointerId) {
          scrubFromClientX(e.clientX, true);
          return;
        }
        if (e.pointerType === 'mouse' && config.interactiveSeek) {
          scrubFromClientX(e.clientX, false);
        }
      },
      [config.interactiveSeek, scrubFromClientX]
    );

    const handleSeekEnd = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
      const s = seekSessionRef.current;
      if (!s || s.pointerId !== e.pointerId) return;
      seekSessionRef.current = null;
      setIsScrubbing(false);
      setScrubTooltip(null);
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }, []);

    const neonAnimEnabled = config.neonAnimEnabled !== false;
    const neonAnimSpeed = Math.max(0.25, Math.min(3.5, config.neonAnimSpeed ?? 1.0));
    const animDurationSec = (2.2 / neonAnimSpeed).toFixed(2);

    const styles = useMemo(() => {
      const [lr, lg, lb] = hexToRgbTuple(config.lineColor, [255, 23, 68]);
      const [tr, tg, tb] = hexToRgbTuple(config.trackBgColor, [38, 8, 15]);
      const [dr, dg, db] = hexToRgbTuple(config.dotColor, [255, 255, 255]);
      const [nr, ng, nb] = hexToRgbTuple(config.numberColor, [255, 255, 255]);

      const glowStrength = Math.max(0, config.lineGlowStrength);
      const glowAlpha = Math.min(0.88, 0.14 + glowStrength * 0.24);
      const glowBandHeightPx = Math.max(
        config.lineHeightPx + 10,
        Math.round(config.lineHeightPx * 3 + glowStrength * 8)
      );
      const trackAuraHeightPx = Math.max(10, Math.round(glowBandHeightPx * 0.65));
      const bloomOpacity = Math.min(1.0, config.dotBloomIntensity * 0.56);
      const numberGlowRadius = Math.round(4 + glowStrength * 4.5);
      const numberShadow =
        glowStrength > 0.05
          ? `0 1px 2px rgba(0,0,0,0.95), 0 0 ${numberGlowRadius}px rgba(${nr},${ng},${nb},${Math.min(
              0.85,
              0.28 + glowStrength * 0.22
            ).toFixed(2)})`
          : '0 1px 2px rgba(0,0,0,0.95)';

      // Smooth repeating light-wave gradients (used inside 200% seamless loop strips)
      const activeBeamGradient = `linear-gradient(90deg,
        rgba(${lr},${lg},${lb},0.92) 0%,
        rgba(255,255,255,0.98) 12%,
        rgba(${dr},${dg},${db},0.96) 24%,
        rgba(${lr},${lg},${lb},0.94) 38%,
        rgba(255,255,255,0.98) 50%,
        rgba(${dr},${dg},${db},0.96) 62%,
        rgba(${lr},${lg},${lb},0.94) 76%,
        rgba(255,255,255,0.98) 88%,
        rgba(${lr},${lg},${lb},0.92) 100%)`;

      const staticCoreBg = `linear-gradient(180deg, rgba(255,255,255,0.94) 0%, rgba(${lr},${lg},${lb},1) 52%, rgba(${lr},${lg},${lb},0.92) 100%)`;

      const glowWaveGradient = `linear-gradient(90deg,
        rgba(${lr},${lg},${lb},${(glowAlpha * 0.55).toFixed(2)}) 0%,
        rgba(${lr},${lg},${lb},${glowAlpha.toFixed(2)}) 14%,
        rgba(${dr},${dg},${db},${(glowAlpha * 0.85).toFixed(2)}) 26%,
        rgba(${lr},${lg},${lb},${(glowAlpha * 0.45).toFixed(2)}) 38%,
        rgba(${lr},${lg},${lb},${glowAlpha.toFixed(2)}) 50%,
        rgba(${dr},${dg},${db},${(glowAlpha * 0.85).toFixed(2)}) 64%,
        rgba(${lr},${lg},${lb},${(glowAlpha * 0.45).toFixed(2)}) 78%,
        rgba(${lr},${lg},${lb},${glowAlpha.toFixed(2)}) 90%,
        rgba(${lr},${lg},${lb},${(glowAlpha * 0.55).toFixed(2)}) 100%)`;

      const trackShimmerGradient = `linear-gradient(90deg,
        rgba(${lr},${lg},${lb},0.06) 0%,
        rgba(${lr},${lg},${lb},0.28) 18%,
        rgba(${dr},${dg},${db},0.18) 32%,
        rgba(${lr},${lg},${lb},0.05) 50%,
        rgba(${lr},${lg},${lb},0.28) 68%,
        rgba(${dr},${dg},${db},0.18) 82%,
        rgba(${lr},${lg},${lb},0.06) 100%)`;

      const horizEdgeMask =
        'linear-gradient(90deg, transparent 0%, #000 7%, #000 93%, transparent 100%)';
      const verticalSoftMask =
        'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.45) 32%, #000 50%, rgba(0,0,0,0.45) 68%, transparent 100%)';
      const activeTipMask =
        'linear-gradient(90deg, transparent 0%, #000 5%, #000 88%, transparent 100%)';

      return {
        glowBandHeightPx,
        trackAuraHeightPx,
        activeBeamGradient,
        staticCoreBg,
        glowWaveGradient,
        trackShimmerGradient,
        horizEdgeMask,
        verticalSoftMask,
        activeTipMask,
        accentRgba: `rgba(${lr},${lg},${lb},0.42)`,
        trackBaseBg: `rgba(${tr},${tg},${tb},0.82)`,
        trackAuraBg: `rgba(${lr},${lg},${lb},${Math.min(0.24, 0.05 + glowStrength * 0.07).toFixed(2)})`,
        dotBloomBg: `radial-gradient(circle, rgba(255,255,255,${Math.min(0.95, bloomOpacity).toFixed(2)}) 0%, rgba(${dr},${dg},${db},${Math.min(0.9, bloomOpacity).toFixed(2)}) 26%, rgba(${dr},${dg},${db},${(bloomOpacity * 0.42).toFixed(2)}) 54%, rgba(${dr},${dg},${db},0.08) 76%, transparent 92%)`,
        dotCoreBg: `radial-gradient(circle, #ffffff 0%, #ffffff 34%, rgba(${dr},${dg},${db},1) 76%, rgba(${dr},${dg},${db},0.92) 100%)`,
        dotRingColor: `rgba(${dr},${dg},${db},0.72)`,
        numberStyle: {
          color: config.numberColor,
          fontSize: `${config.numberSizePx}px`,
          textShadow: numberShadow,
        } as React.CSSProperties,
      };
    }, [
      config.dotBloomIntensity,
      config.dotColor,
      config.lineColor,
      config.lineGlowStrength,
      config.lineHeightPx,
      config.numberColor,
      config.numberSizePx,
      config.trackBgColor,
    ]);

    if (!config.enabled) return null;

    const clampedPosX = Math.max(8, Math.min(92, config.posX));
    const clampedPosY = Math.max(6, Math.min(94, config.posY));
    const showTicks = isScrubbing || isTrackHovered;
    const activeDur = Math.max(0.1, durationSecRef.current || initialDuration || 8);

    return (
      <div
        ref={rootRef}
        onPointerDown={handleMoveStart}
        onPointerMove={handleMoveDrag}
        onPointerUp={handleMoveEnd}
        onPointerCancel={handleMoveEnd}
        style={
          {
            left: `${clampedPosX}%`,
            top: `${clampedPosY}%`,
            width: `${config.widthPct}vw`,
            maxWidth: 'min(94vw, 490px)',
            opacity: config.opacity,
            transform: `translate3d(-50%, -50%, 0) scale(${config.scale})`,
            transformOrigin: 'center center',
            '--fvp-anim-duration': `${animDurationSec}s`,
          } as React.CSSProperties
        }
        className={`fixed z-20 select-none pointer-events-auto flex flex-col items-center ${
          config.draggable ? 'touch-none' : ''
        }`}
      >
        {/* Subtle Jump / Action Flash Indicator */}
        {jumpFlash && (
          <div
            style={{ color: config.numberColor, textShadow: styles.numberStyle.textShadow }}
            className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-[#050507]/95 border border-[#ff1744]/75 shadow-[0_0_12px_rgba(255,23,68,0.45)] font-mono-tabular text-[10px] font-bold leading-none pointer-events-none"
          >
            {jumpFlash}
          </div>
        )}

        {/* Signature Minimal Glowing Line Row: 0:20 -------•------- 4:20 */}
        <div className="w-full flex items-center gap-2">
          {config.showPlayPauseBtn && (
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              style={{ color: config.numberColor, textShadow: styles.numberStyle.textShadow }}
              className="min-w-[30px] min-h-[34px] flex items-center justify-center shrink-0 active:scale-90 transition-transform bg-transparent"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>
          )}

          {/* Left Timestamp (double-tap to jump -5s / -1f when paused; drag to reposition) */}
          <span
            ref={timeRef}
            onClick={handleLeftTimeClick}
            title={isPlaying ? 'Drag to move · Double-tap: -5s' : 'Drag to move · Double-tap: -1 frame'}
            style={styles.numberStyle}
            className={`font-mono-tabular font-bold leading-none tracking-tight shrink-0 min-w-[3.4ch] text-right ${
              config.draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
            }`}
          >
            {formatFreePlayerTime(initialTime)}
          </span>

          {/* Clean Neon Line + Dot "•" Interactive Track */}
          <div
            ref={trackHitRef}
            data-player-seek="true"
            role="slider"
            aria-label="Free view playback seek bar"
            onPointerDown={handleSeekDown}
            onPointerMove={handleSeekMove}
            onPointerUp={handleSeekEnd}
            onPointerCancel={handleSeekEnd}
            onPointerEnter={() => setIsTrackHovered(true)}
            onPointerLeave={() => {
              setIsTrackHovered(false);
              if (!seekSessionRef.current) setScrubTooltip(null);
            }}
            className={`relative flex-1 min-w-[72px] h-[38px] flex items-center touch-none ${
              config.interactiveSeek ? 'cursor-pointer' : 'pointer-events-none'
            }`}
          >
            {/* Hover / Scrub Live Tooltip */}
            {scrubTooltip && (
              <div
                style={{
                  left: `${Math.max(8, Math.min(92, scrubTooltip.pct)).toFixed(2)}%`,
                  transform: 'translate3d(-50%, -100%, 0)',
                  color: config.numberColor,
                  borderColor: scrubTooltip.isDrag ? '#ff1744' : 'rgba(255,23,68,0.5)',
                }}
                className="absolute -top-1 px-2 py-0.5 rounded-md bg-[#050507]/95 border shadow-[0_0_12px_rgba(255,23,68,0.35)] text-[10px] font-mono-tabular font-bold leading-none whitespace-nowrap pointer-events-none"
              >
                {formatFreePlayerTime(scrubTooltip.timeSec)} · F{Math.round(scrubTooltip.timeSec * 30)}
                {scrubTooltip.isDrag && (
                  <span className="text-zinc-400 font-medium ml-1">
                    -{formatFreePlayerTime(Math.max(0, activeDur - scrubTooltip.timeSec))}
                  </span>
                )}
              </div>
            )}

            {/* Hover Preview Hairline Tick */}
            {scrubTooltip && !scrubTooltip.isDrag && (
              <span
                aria-hidden="true"
                style={{ left: `${scrubTooltip.pct.toFixed(2)}%` }}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[1.5px] h-4 rounded-full bg-white/60 pointer-events-none"
              />
            )}

            {/* Subtle Quarter Marks (25/50/75%) revealed on hover/scrub */}
            {showTicks && (
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 pointer-events-none">
                {[25, 50, 75].map((pctMark) => (
                  <span
                    key={pctMark}
                    style={{ left: `${pctMark}%` }}
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[1px] h-2.5 bg-white/25 rounded-full"
                  />
                ))}
              </div>
            )}

            {/* A-B Loop Range Highlight & Pins */}
            {abLoopConfig?.enabled && abLoopConfig.showMarkersOnFreeView && activeDur > 0.1 && (
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-4 pointer-events-none">
                {(() => {
                  const pctA = Math.max(0, Math.min(100, (abLoopConfig.pointA / activeDur) * 100));
                  const pctB = Math.max(pctA + 0.5, Math.min(100, (abLoopConfig.pointB / activeDur) * 100));
                  return (
                    <>
                      <div
                        style={{ left: `${pctA}%`, width: `${pctB - pctA}%` }}
                        className="absolute top-1/2 -translate-y-1/2 h-[6px] rounded-full bg-cyan-400/25 border-x border-cyan-300/70"
                      />
                      <span
                        style={{ left: `${pctA}%` }}
                        className="absolute -top-2 -translate-x-1/2 text-[7px] font-mono-tabular font-bold text-cyan-300 leading-none"
                      >
                        A
                      </span>
                      <span
                        style={{ left: `${pctB}%` }}
                        className="absolute -top-2 -translate-x-1/2 text-[7px] font-mono-tabular font-bold text-rose-300 leading-none"
                      >
                        B
                      </span>
                    </>
                  );
                })()}
              </div>
            )}

            {/* Layer 1: Feathered Ambient Aura Along Full Line */}
            <div
              style={{
                height: `${styles.trackAuraHeightPx}px`,
                maskImage: styles.horizEdgeMask,
                WebkitMaskImage: styles.horizEdgeMask,
              }}
              className="absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden pointer-events-none"
            >
              <div
                style={{
                  background: styles.trackAuraBg,
                  maskImage: styles.verticalSoftMask,
                  WebkitMaskImage: styles.verticalSoftMask,
                }}
                className="w-full h-full"
              />
            </div>

            {/* Layer 2: Unfilled Base Track + Subtle Animated Neon Shimmer */}
            <div
              style={{
                height: `${showTicks ? Math.max(config.lineHeightPx + 1, 3) : config.lineHeightPx}px`,
                backgroundColor: styles.trackBaseBg,
              }}
              className="absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-full overflow-hidden pointer-events-none transition-[height] duration-150"
            >
              {neonAnimEnabled && (
                <div
                  style={{ background: styles.trackShimmerGradient }}
                  className="w-[200%] h-full fvp-track-flow"
                />
              )}
            </div>

            {/* Layer 3: Feathered Active Neon Glow Aura */}
            {config.lineGlowStrength > 0.02 && (
              <div
                style={{
                  height: `${isScrubbing ? styles.glowBandHeightPx + 4 : styles.glowBandHeightPx}px`,
                  maskImage: styles.horizEdgeMask,
                  WebkitMaskImage: styles.horizEdgeMask,
                }}
                className="absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden pointer-events-none transition-[height] duration-150"
              >
                <div
                  style={{
                    maskImage: styles.verticalSoftMask,
                    WebkitMaskImage: styles.verticalSoftMask,
                  }}
                  className="w-full h-full"
                >
                  <div
                    ref={glowFillRef}
                    style={{
                      transform: 'translate3d(-100%, 0, 0)',
                      willChange: 'transform',
                      maskImage: styles.activeTipMask,
                      WebkitMaskImage: styles.activeTipMask,
                    }}
                    className="w-full h-full overflow-hidden"
                  >
                    <div
                      style={{ background: styles.glowWaveGradient }}
                      className={neonAnimEnabled ? 'w-[200%] h-full fvp-beam-flow' : 'w-full h-full'}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Layer 4: Crisp Rounded Active Neon Tube Core with Flowing Light Beams */}
            <div
              style={{
                height: `${showTicks ? Math.max(config.lineHeightPx + 1, 3) : config.lineHeightPx}px`,
              }}
              className="absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-full overflow-hidden pointer-events-none transition-[height] duration-150"
            >
              <div
                ref={fillRef}
                style={{
                  transform: 'translate3d(-100%, 0, 0)',
                  willChange: 'transform',
                }}
                className="w-full h-full rounded-full overflow-hidden"
              >
                <div
                  style={{
                    background: neonAnimEnabled ? styles.activeBeamGradient : styles.staticCoreBg,
                  }}
                  className={neonAnimEnabled ? 'w-[200%] h-full fvp-beam-flow' : 'w-full h-full'}
                />
              </div>
            </div>

            {/* Layer 5: Glowing Neon Dot "•" with Breathing Radial Halo & Crisp Scrub Ring */}
            <div
              ref={dotWrapperRef}
              style={{
                transform: 'translate3d(0%, 0, 0)',
                willChange: 'transform',
              }}
              className="absolute inset-0 pointer-events-none"
            >
              {config.dotBloomIntensity > 0.02 && (
                <div
                  style={{
                    left: 0,
                    top: '50%',
                    width: `${isScrubbing ? config.dotBloomSizePx * 1.2 : config.dotBloomSizePx}px`,
                    height: `${isScrubbing ? config.dotBloomSizePx * 1.2 : config.dotBloomSizePx}px`,
                    background: styles.dotBloomBg,
                    transform: 'translate3d(-50%, -50%, 0)',
                  }}
                  className={`absolute rounded-full pointer-events-none transition-[width,height] duration-150 ${
                    neonAnimEnabled ? 'fvp-dot-pulse' : ''
                  }`}
                />
              )}
              {(isScrubbing || isTrackHovered) && (
                <div
                  style={{
                    left: 0,
                    top: '50%',
                    width: `${config.dotSizePx + (isScrubbing ? 10 : 6)}px`,
                    height: `${config.dotSizePx + (isScrubbing ? 10 : 6)}px`,
                    borderColor: styles.dotRingColor,
                    transform: 'translate3d(-50%, -50%, 0)',
                  }}
                  className="absolute rounded-full border pointer-events-none transition-[width,height] duration-150"
                />
              )}
              <div
                style={{
                  left: 0,
                  top: '50%',
                  width: `${isScrubbing ? config.dotSizePx + 3 : isTrackHovered ? config.dotSizePx + 1 : config.dotSizePx}px`,
                  height: `${isScrubbing ? config.dotSizePx + 3 : isTrackHovered ? config.dotSizePx + 1 : config.dotSizePx}px`,
                  background: styles.dotCoreBg,
                  transform: 'translate3d(-50%, -50%, 0)',
                }}
                className="absolute rounded-full pointer-events-none transition-[width,height] duration-150"
              />
            </div>
          </div>

          {/* Right Duration / Remaining Time Toggle (single-tap toggles -rem, double-tap jumps +5s / +1f) */}
          <span
            onClick={handleRightTimeClick}
            title={
              isPlaying
                ? 'Tap: toggle remaining · Double-tap: +5s'
                : 'Tap: toggle remaining · Double-tap: +1 frame'
            }
            style={styles.numberStyle}
            className={`font-mono-tabular font-bold leading-none tracking-tight shrink-0 min-w-[3.8ch] text-left relative ${
              config.draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
            }`}
          >
            <span
              ref={durationRef}
              className={showRemaining ? 'opacity-0 pointer-events-none select-none' : ''}
            >
              {formatFreePlayerTime(initialDuration)}
            </span>
            {showRemaining && (
              <span className="absolute inset-0 flex items-center justify-start">
                {remainingText || `-${formatFreePlayerTime(initialDuration)}`}
              </span>
            )}
          </span>

          {/* Discreet QoL Tray Toggle */}
          <button
            type="button"
            data-player-qol="true"
            onClick={() => setQolOpen((v) => !v)}
            title={qolOpen ? 'Hide quick controls' : 'Quick playback controls'}
            aria-label={qolOpen ? 'Hide quick playback controls' : 'Show quick playback controls'}
            aria-expanded={qolOpen}
            style={{ color: config.numberColor, opacity: qolOpen ? 0.95 : 0.45 }}
            className="w-5 h-6 flex items-center justify-center rounded-full hover:bg-white/[0.1] hover:opacity-100 shrink-0 transition-opacity bg-transparent"
          >
            {qolOpen ? <X className="w-3 h-3" /> : <MoreHorizontal className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Expandable Sleek QoL Micro-Tray (Obsidian Black + White + Emanating Red Neon) */}
        {qolOpen && (
          <div
            data-player-qol="true"
            className="relative mt-1.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-[#050507]/95 border border-[#ff1744]/75 shadow-[0_0_16px_rgba(255,23,68,0.36)] overflow-hidden"
          >
            <span className="neon-laser-bar absolute top-0 left-0 right-0 pointer-events-none" aria-hidden="true" />
            <button
              type="button"
              onClick={onTogglePlay}
              title={isPlaying ? 'Pause' : 'Play'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-6 h-6 rounded-full flex items-center justify-center text-white hover:bg-white/[0.1] transition-colors bg-transparent"
            >
              {isPlaying ? <Pause className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                onSeekRef.current(0);
                if (timeRef.current) timeRef.current.textContent = '0:00';
                showFlash('0:00');
              }}
              title="Restart from 0:00"
              aria-label="Restart from start"
              className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.1] transition-colors bg-transparent"
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>

            <button
              type="button"
              onClick={() => jumpBySeconds(-5)}
              title="Back 5 seconds"
              aria-label="Back 5 seconds"
              className="h-6 px-1.5 rounded-full flex items-center gap-0.5 text-[9px] font-mono-tabular font-semibold text-zinc-200 hover:text-white hover:bg-white/[0.1] transition-colors bg-transparent"
            >
              <SkipBack className="w-2.5 h-2.5" />
              <span>5</span>
            </button>

            {onStepFrame && (
              <>
                <button
                  type="button"
                  onPointerDown={() => startStep(-1)}
                  onPointerUp={stopStep}
                  onPointerLeave={stopStep}
                  onPointerCancel={stopStep}
                  title="Previous frame (hold to repeat)"
                  aria-label="Previous frame"
                  className="h-6 px-1 rounded-full flex items-center text-[9px] font-mono-tabular text-zinc-300 hover:text-white hover:bg-white/[0.1] transition-colors bg-transparent touch-none select-none"
                >
                  <ChevronLeft className="w-2.5 h-2.5" />1f
                </button>
                <button
                  type="button"
                  onPointerDown={() => startStep(1)}
                  onPointerUp={stopStep}
                  onPointerLeave={stopStep}
                  onPointerCancel={stopStep}
                  title="Next frame (hold to repeat)"
                  aria-label="Next frame"
                  className="h-6 px-1 rounded-full flex items-center text-[9px] font-mono-tabular text-zinc-300 hover:text-white hover:bg-white/[0.1] transition-colors bg-transparent touch-none select-none"
                >
                  1f<ChevronRight className="w-2.5 h-2.5" />
                </button>
              </>
            )}

            {abLoopConfig && onAbLoopChange && (
              <>
                <button
                  type="button"
                  onClick={() => handleSetAbMarker('A')}
                  title="Set A marker"
                  className="h-6 px-1 rounded-full text-[9px] font-mono-tabular font-bold text-cyan-300 hover:bg-cyan-400/20 transition-colors bg-transparent"
                >
                  A
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAbMarker('B')}
                  title="Set B marker"
                  className="h-6 px-1 rounded-full text-[9px] font-mono-tabular font-bold text-rose-300 hover:bg-rose-400/20 transition-colors bg-transparent"
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={handleToggleAbLoop}
                  title="Toggle A-B loop"
                  className={`h-6 px-1.5 rounded-full text-[8.5px] font-mono-tabular font-bold transition-colors ${
                    abLoopConfig.enabled
                      ? 'bg-cyan-400/25 text-cyan-200'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.1] bg-transparent'
                  }`}
                >
                  AB
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => jumpBySeconds(5)}
              title="Forward 5 seconds"
              aria-label="Forward 5 seconds"
              className="h-6 px-1.5 rounded-full flex items-center gap-0.5 text-[9px] font-mono-tabular font-semibold text-zinc-200 hover:text-white hover:bg-white/[0.1] transition-colors bg-transparent"
            >
              <span>5</span>
              <SkipForward className="w-2.5 h-2.5" />
            </button>

            {onToggleLoop && (
              <button
                type="button"
                onClick={onToggleLoop}
                title="Toggle loop"
                aria-label="Toggle loop"
                style={loopPlayback ? { color: config.numberColor } : undefined}
                className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                  loopPlayback ? 'bg-white/[0.12]' : 'text-zinc-400 hover:text-white hover:bg-white/[0.1] bg-transparent'
                }`}
              >
                <Repeat className="w-2.5 h-2.5" />
              </button>
            )}

            {onSpeedChange && (
              <button
                type="button"
                onClick={cycleSpeed}
                title="Cycle playback speed"
                className="h-6 px-1.5 rounded-full text-[9px] font-mono-tabular font-semibold text-zinc-200 hover:text-white hover:bg-white/[0.1] transition-colors bg-transparent"
              >
                {playbackSpeed}x
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onUpdatePosRef.current(50, config.posY);
                showFlash('Centered');
              }}
              title="Center player horizontally"
              aria-label="Center player horizontally"
              className="w-6 h-6 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.1] transition-colors bg-transparent"
            >
              <Crosshair className="w-2.5 h-2.5" />
            </button>
          </div>
        )}
      </div>
    );
  }
);
