import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { setUiSliderDragging } from '../../mmd/UiTheme';

export interface SliderRowProps {
  label: string;
  description?: string;
  value: number;
  defaultValue?: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  rose?: boolean;
  locked?: boolean;
  testAction?: {
    label: string;
    onClick: () => void;
  };
  propKey?: string;
  testLabel?: string;
  testZone?: string;
  onTestZone?: (zone: string) => void;
  onChange?: (val: number) => void;
  onChangeKey?: (key: string, val: number) => void;
}

export const SliderRow: React.FC<SliderRowProps> = React.memo(
  ({
    label,
    description,
    value,
    defaultValue,
    min,
    max,
    step,
    unit = '',
    rose,
    locked = false,
    testAction,
    propKey,
    testLabel,
    testZone,
    onTestZone,
    onChange,
    onChangeKey,
  }) => {
    const emitChange = useCallback(
      (nextVal: number) => {
        if (onChange) {
          onChange(nextVal);
        } else if (onChangeKey && propKey) {
          onChangeKey(propKey, nextVal);
        }
      },
      [onChange, onChangeKey, propKey]
    );
    const trackRef = useRef<HTMLDivElement>(null);
    const fillRef = useRef<HTMLDivElement>(null);
    const thumbRef = useRef<HTMLDivElement>(null);
    const valueTextRef = useRef<HTMLSpanElement>(null);

    const draggingRef = useRef(false);
    const rafRef = useRef<number | null>(null);
    const pendingXRef = useRef<number | null>(null);
    const trackRectRef = useRef<{ left: number; width: number }>({ left: 0, width: 0 });
    const lastEmittedRef = useRef<number>(value);
    const [isDragging, setIsDragging] = useState(false);

    if (!draggingRef.current) {
      lastEmittedRef.current = value;
    }

    const span = Math.max(1e-6, max - min);
    const ratio = Math.max(0, Math.min(1, (value - min) / span));
    const pct = ratio * 100;

    const resetTarget =
      typeof defaultValue === 'number' && Number.isFinite(defaultValue)
        ? Math.max(min, Math.min(max, defaultValue))
        : min <= 0 && max >= 0
          ? 0
          : min <= 1 && max >= 1
            ? 1
            : Number((min + Math.round((span * 0.5) / step) * step).toFixed(6));

    const defaultRatio = Math.max(0, Math.min(1, (resetTarget - min) / span));
    const defaultPct = defaultRatio * 100;
    const isAtDefault = Math.abs(value - resetTarget) < Math.max(1e-5, step * 0.25);

    const formatVal = useCallback(
      (v: number) => `${Number.isInteger(step) ? v : v.toFixed(2)}${unit}`,
      [step, unit]
    );

    const applyVisualTransform = useCallback(
      (snapped: number, trackWidth: number) => {
        const r = Math.max(0, Math.min(1, (snapped - min) / span));
        if (fillRef.current) {
          fillRef.current.style.transform = `scaleX(${r})`;
        }
        if (thumbRef.current && trackWidth > 0) {
          const thumbX = Math.max(0, Math.min(trackWidth - 28, r * trackWidth - 14));
          thumbRef.current.style.left = '0px';
          thumbRef.current.style.transform = `translate3d(${thumbX.toFixed(1)}px, -50%, 0)`;
        }
        if (valueTextRef.current) {
          valueTextRef.current.textContent = formatVal(snapped);
        }
      },
      [formatVal, min, span]
    );

    const commitClientX = useCallback(
      (clientX: number, remeasure = false) => {
        if (locked) return;
        let { left, width } = trackRectRef.current;
        if ((remeasure || width <= 0) && trackRef.current) {
          const rect = trackRef.current.getBoundingClientRect();
          left = rect.left;
          width = rect.width;
          trackRectRef.current = { left, width };
        }
        if (width <= 0) return;

        const r = Math.max(0, Math.min(1, (clientX - left) / width));
        const rawVal = min + r * span;
        const steps = Math.round((rawVal - min) / step);
        const snapped = Math.max(min, Math.min(max, Number((min + steps * step).toFixed(6))));

        if (draggingRef.current) {
          applyVisualTransform(snapped, width);
        }

        if (snapped !== lastEmittedRef.current) {
          lastEmittedRef.current = snapped;
          emitChange(snapped);
        }
      },
      [applyVisualTransform, emitChange, locked, max, min, span, step]
    );

    const scheduleMove = useCallback(
      (clientX: number) => {
        pendingXRef.current = clientX;
        if (rafRef.current !== null) return;
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          if (pendingXRef.current !== null) {
            commitClientX(pendingXRef.current, false);
          }
        });
      },
      [commitClientX]
    );

    useEffect(() => {
      return () => {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
        }
        if (draggingRef.current) {
          draggingRef.current = false;
          setUiSliderDragging(false);
        }
      };
    }, []);

    // Only holding & dragging the slider thumb button moves the slider (prevents accidental track clicks/scroll touches)
    const handleThumbPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (locked) return;
      e.preventDefault();
      e.stopPropagation();
      if (trackRef.current) {
        const rect = trackRef.current.getBoundingClientRect();
        trackRectRef.current = { left: rect.left, width: rect.width };
      }
      lastEmittedRef.current = value;
      draggingRef.current = true;
      setUiSliderDragging(true);
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore unsupported pointer capture
      }
    };

    const handleThumbPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current || locked) return;
      e.preventDefault();
      scheduleMove(e.clientX);
    };

    const handleThumbPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      commitClientX(e.clientX, true);
      draggingRef.current = false;
      setUiSliderDragging(false);
      setIsDragging(false);
      if (thumbRef.current) {
        const finalPct = Math.max(0, Math.min(1, (lastEmittedRef.current - min) / span)) * 100;
        thumbRef.current.style.left = `clamp(0px, calc(${finalPct}% - 14px), calc(100% - 28px))`;
        thumbRef.current.style.transform = '';
      }
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const handleReset = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        if (locked) return;
        emitChange(resetTarget);
      },
      [emitChange, locked, resetTarget]
    );

    const formattedDefault = `${Number.isInteger(step) ? resetTarget : resetTarget.toFixed(2)}${unit}`;

    return (
      <div className="space-y-0.5 min-w-0 py-0.5">
        <div className="flex items-center justify-between gap-2 text-[10.5px] leading-tight min-w-0">
          <span
            className={`min-w-0 flex-1 font-medium truncate transition-colors ${
              isDragging ? 'text-white' : isAtDefault ? 'text-zinc-200' : 'text-white'
            }`}
          >
            {label}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {(testAction || (testZone && onTestZone)) && (
              <button
                type="button"
                onClick={() => {
                  if (testAction) testAction.onClick();
                  else if (testZone && onTestZone) onTestZone(testZone);
                }}
                className={`pointer-events-auto px-1.5 py-0.5 rounded text-[9px] font-semibold bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 transition-colors ${
                  rose ? 'neon-pink' : 'neon-cyan'
                }`}
              >
                {testAction ? testAction.label : testLabel || 'Poke'}
              </button>
            )}
            <span
              ref={valueTextRef}
              onDoubleClick={handleReset}
              title={`Double-click to reset to ${formattedDefault}`}
              className={`font-mono-tabular text-[10px] whitespace-nowrap px-1.5 py-0.5 rounded bg-black/45 border select-none cursor-default transition-colors ${
                isAtDefault
                  ? 'border-white/[0.07] text-zinc-300'
                  : rose
                    ? 'border-white/[0.18] neon-pink'
                    : 'border-white/[0.18] neon-cyan'
              }`}
            >
              {formatVal(value)}
            </span>
            <button
              type="button"
              onClick={handleReset}
              disabled={isAtDefault || locked}
              title={`Reset ${label} to ${formattedDefault}`}
              aria-label={`Reset ${label}`}
              className={`pointer-events-auto w-5 h-5 rounded flex items-center justify-center bg-transparent transition-all ${
                isAtDefault
                  ? 'text-zinc-600 opacity-35 cursor-default'
                  : rose
                    ? 'neon-pink hover:bg-white/[0.08] opacity-90 hover:opacity-100'
                    : 'neon-cyan hover:bg-white/[0.08] opacity-90 hover:opacity-100'
              }`}
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          className={`relative w-full h-5 flex items-center select-none touch-pan-y rgb-slider-track ${
            locked ? 'opacity-55 pointer-events-none' : ''
          }`}
        >
          <div className="relative w-full h-[5px] rounded-full pointer-events-none overflow-hidden bg-white/[0.09]">
            <div
              ref={fillRef}
              className="w-full h-full rounded-full"
              style={{
                transformOrigin: 'left center',
                transform: `scaleX(${ratio})`,
                background: rose
                  ? 'linear-gradient(90deg, rgba(var(--ui-secondary-rgb, 255, 0, 127), 0.45) 0%, var(--ui-secondary-color, #ff007f) 70%, #ffffff 100%)'
                  : 'linear-gradient(90deg, rgba(var(--ui-accent-rgb, 0, 240, 255), 0.45) 0%, var(--ui-accent-color, #00f0ff) 70%, #ffffff 100%)',
                willChange: isDragging ? 'transform' : undefined,
              }}
            />
          </div>

          {/* Subtle default-value reference tick */}
          {defaultPct > 2 && defaultPct < 98 && (
            <span
              aria-hidden="true"
              style={{ left: `${defaultPct.toFixed(2)}%` }}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[1.5px] h-2.5 rounded-full bg-white/30 pointer-events-none"
            />
          )}

          {/* Dedicated 28x20 touch-safe thumb grip with animated GPU neon halo dot */}
          <div
            ref={thumbRef}
            onPointerDown={handleThumbPointerDown}
            onPointerMove={handleThumbPointerMove}
            onPointerUp={handleThumbPointerUp}
            onPointerCancel={handleThumbPointerUp}
            className="absolute top-1/2 -translate-y-1/2 w-7 h-5 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
            style={{
              left: `clamp(0px, calc(${pct}% - 14px), calc(100% - 28px))`,
              willChange: isDragging ? 'transform' : undefined,
            }}
          >
            <span className="slider-neon-halo" aria-hidden="true" />
            <div
              className={`slider-neon-dot transition-transform duration-100 ${
                isDragging ? 'scale-125' : ''
              }`}
            />
          </div>
        </div>

        {description && (
          <div className="text-[9.5px] text-zinc-400 leading-snug break-words">{description}</div>
        )}
      </div>
    );
  }
);
