import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Crosshair, RotateCcw, Zap } from 'lucide-react';

interface WalkModePadProps {
  hudScale?: number;
  bottomOffset?: number;
  onMove: (strafeX: number, moveZ: number, vertY: number, sprint: boolean) => void;
  onLook: (dx: number, dy: number) => void;
  onAdjustHeight: (delta: number) => void;
  onResetPosition: () => void;
}

const PAD_SIZE = 96;
const PAD_RADIUS = 34;

export const WalkModePad: React.FC<WalkModePadProps> = ({
  hudScale = 1,
  bottomOffset = 0,
  onMove,
  onLook,
  onAdjustHeight,
  onResetPosition,
}) => {
  const uid = useId().replace(/:/g, '');
  const knurlId = `walk-knurl-${uid}`;
  const thumbKnurlId = `walk-thumb-knurl-${uid}`;

  const joyPadRef = useRef<HTMLDivElement | null>(null);
  const joyPointerRef = useRef<number | null>(null);
  const vecRef = useRef({ x: 0, z: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [sprint, setSprint] = useState(false);

  const lookPointerRef = useRef<number | null>(null);
  const lastLookPosRef = useRef({ x: 0, y: 0 });
  const [lookActive, setLookActive] = useState(false);
  const [lookPip, setLookPip] = useState({ x: 0, y: 0 });

  const emitMove = useCallback(
    (x: number, z: number, nextSprint: boolean) => {
      vecRef.current = { x, z };
      onMove(x, z, 0, nextSprint);
    },
    [onMove]
  );

  const updateJoyFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = joyPadRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = (clientX - cx) / Math.max(0.5, rect.width / PAD_SIZE);
      let dy = (clientY - cy) / Math.max(0.5, rect.height / PAD_SIZE);
      const dist = Math.hypot(dx, dy);
      if (dist > PAD_RADIUS) {
        dx = (dx / dist) * PAD_RADIUS;
        dy = (dy / dist) * PAD_RADIUS;
      }
      setKnob({ x: dx, y: dy });
      emitMove(dx / PAD_RADIUS, -dy / PAD_RADIUS, sprint);
    },
    [emitMove, sprint]
  );

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyPointerRef.current = e.pointerId;
    setJoyActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer
    }
    updateJoyFromClient(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoyFromClient(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerRef.current = null;
    setJoyActive(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer
    }
    setKnob({ x: 0, y: 0 });
    emitMove(0, 0, sprint);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    lookPointerRef.current = e.pointerId;
    lastLookPosRef.current = { x: e.clientX, y: e.clientY };
    setLookActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - lastLookPosRef.current.x;
    const dy = e.clientY - lastLookPosRef.current.y;
    lastLookPosRef.current = { x: e.clientX, y: e.clientY };
    setLookPip({
      x: Math.max(-18, Math.min(18, dx * 0.95)),
      y: Math.max(-18, Math.min(18, dy * 0.95)),
    });
    onLook(dx, dy);
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    lookPointerRef.current = null;
    setLookActive(false);
    setLookPip({ x: 0, y: 0 });
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer
    }
  };

  const handleToggleSprint = () => {
    setSprint((prev) => {
      const next = !prev;
      onMove(vecRef.current.x, vecRef.current.z, 0, next);
      return next;
    });
  };

  useEffect(() => {
    return () => {
      onMove(0, 0, 0, false);
    };
  }, [onMove]);

  const bottomCss = `calc(max(12px, env(safe-area-inset-bottom, 12px)) + ${bottomOffset}px)`;

  return (
    <>
      {/* LEFT SIDE: Tactile Textured Movement Joystick + Quick Elevation / Sprint Strip */}
      <div
        style={{
          transform: `scale(${hudScale})`,
          left: 'max(10px, env(safe-area-inset-left, 10px))',
          bottom: bottomCss,
        }}
        className="fixed z-20 flex items-end gap-2.5 origin-bottom-left pointer-events-none select-none"
      >
        <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
          <div
            ref={joyPadRef}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
            style={{ touchAction: 'none', width: `${PAD_SIZE}px`, height: `${PAD_SIZE}px` }}
            className="relative rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing"
          >
            {/* Outer Animated Radiating Red Neon Halo */}
            <span
              aria-hidden="true"
              className="neon-emanate-wave pointer-events-none rounded-full"
            />
            <span
              aria-hidden="true"
              className={`absolute inset-0 rounded-full border transition-shadow duration-150 ${
                joyActive
                  ? 'border-[#ff1744] shadow-[0_0_22px_rgba(255,23,68,0.68),inset_0_0_16px_rgba(255,23,68,0.28)]'
                  : 'border-[#ff1744]/75 shadow-[0_0_16px_rgba(255,23,68,0.42),inset_0_0_12px_rgba(0,0,0,0.9)]'
              }`}
            />

            {/* Procedural Knurled Carbon Matte Black SVG Well + Crisp White Compass Ticks */}
            <svg
              viewBox="0 0 96 96"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full rounded-full pointer-events-none overflow-hidden"
            >
              <defs>
                <pattern id={knurlId} width="8" height="8" patternUnits="userSpaceOnUse">
                  <rect width="8" height="8" fill="#050507" />
                  <path d="M0 4L4 0L8 4L4 8Z" fill="#0f0f14" stroke="#1c1c24" strokeWidth="0.6" />
                  <circle cx="4" cy="4" r="0.7" fill="#272730" />
                </pattern>
              </defs>
              <circle cx="48" cy="48" r="47" fill={`url(#${knurlId})`} />
              <circle cx="48" cy="48" r="34" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1" strokeDasharray="3 3" />
              <circle cx="48" cy="48" r="20" fill="none" stroke="rgba(255,23,68,0.34)" strokeWidth="1" />
              {/* N / S / E / W Crisp White & Red Axis Ticks */}
              <line x1="48" y1="6" x2="48" y2="14" stroke="#ff1744" strokeWidth="2" strokeLinecap="round" />
              <line x1="48" y1="82" x2="48" y2="90" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="6" y1="48" x2="14" y2="48" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="82" y1="48" x2="90" y2="48" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" strokeLinecap="round" />
            </svg>

            {/* Tactile Knurled Thumb Puck */}
            <div
              style={{
                transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
                willChange: 'transform',
              }}
              className={`relative w-10 h-10 rounded-full bg-[#09090d] border flex items-center justify-center pointer-events-none transition-colors ${
                joyActive
                  ? 'border-white shadow-[0_0_18px_#ff1744,0_0_6px_#ffffff]'
                  : 'border-[#ff1744]/90 shadow-[0_0_14px_rgba(255,23,68,0.6)]'
              }`}
            >
              <svg viewBox="0 0 40 40" aria-hidden="true" className="absolute inset-0 w-full h-full rounded-full">
                <defs>
                  <pattern id={thumbKnurlId} width="5" height="5" patternUnits="userSpaceOnUse">
                    <rect width="5" height="5" fill="#0b0b10" />
                    <circle cx="2.5" cy="2.5" r="0.85" fill="#23232c" />
                  </pattern>
                </defs>
                <circle cx="20" cy="20" r="18.5" fill={`url(#${thumbKnurlId})`} />
                <circle cx="20" cy="20" r="13" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
              </svg>
              <span className="relative text-[10px] font-bold tracking-wider text-white drop-shadow-[0_0_6px_#ff1744]">
                W
              </span>
            </div>
          </div>

          <span className="text-[9px] font-semibold tracking-[0.14em] uppercase text-white/85 whitespace-nowrap">
            {sprint ? 'SPRINT' : 'MOVE'}
          </span>
        </div>

        {/* Vertical Matte Black + Red Neon Utility Rail */}
        <div className="flex flex-col gap-1.5 pointer-events-auto mb-5">
          <button
            type="button"
            onClick={handleToggleSprint}
            title="Walk / Run Speed (Shift)"
            aria-label="Toggle Sprint"
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all active:scale-90 ${
              sprint
                ? 'border-[#ff1744] bg-[#2a0711] text-white shadow-[0_0_14px_rgba(255,23,68,0.7)]'
                : 'border-white/25 bg-[#050507]/95 text-white/80 hover:border-[#ff1744]/70 hover:text-white'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${sprint ? 'text-[#ff1744] fill-[#ff1744]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onAdjustHeight(0.18)}
            title="Raise Eye Height (E)"
            aria-label="Raise Eye Height"
            className="w-8 h-8 rounded-lg border border-white/25 bg-[#050507]/95 text-white/90 hover:border-[#ff1744]/70 flex items-center justify-center active:scale-90 transition-colors"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onAdjustHeight(-0.18)}
            title="Lower Eye Height (Q)"
            aria-label="Lower Eye Height"
            className="w-8 h-8 rounded-lg border border-white/25 bg-[#050507]/95 text-white/90 hover:border-[#ff1744]/70 flex items-center justify-center active:scale-90 transition-colors"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onResetPosition}
            title="Reset Walk Position in Front of Model"
            aria-label="Reset Walk Position"
            className="w-8 h-8 rounded-lg border border-[#ff1744]/65 bg-[#050507]/95 text-[#ff1744] hover:text-white hover:border-[#ff1744] shadow-[0_0_10px_rgba(255,23,68,0.28)] flex items-center justify-center active:scale-90 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* RIGHT SIDE: Dedicated Dual-Touch Aim / Freelook Touch Zone */}
      <div
        style={{
          transform: `scale(${hudScale})`,
          right: 'max(10px, env(safe-area-inset-right, 10px))',
          bottom: bottomCss,
        }}
        className="fixed z-20 flex flex-col items-center gap-1.5 origin-bottom-right pointer-events-none select-none"
      >
        <div
          onPointerDown={handleLookDown}
          onPointerMove={handleLookMove}
          onPointerUp={handleLookEnd}
          onPointerCancel={handleLookEnd}
          style={{ touchAction: 'none' }}
          aria-label="Aim and Freelook area"
          className={`relative w-[138px] h-[116px] rounded-xl pointer-events-auto cursor-crosshair overflow-hidden transition-shadow duration-150 ${
            lookActive
              ? 'bg-[#080507]/85 border border-[#ff1744] shadow-[0_0_22px_rgba(255,23,68,0.58),inset_0_0_18px_rgba(255,23,68,0.18)]'
              : 'bg-[#050507]/75 border border-[#ff1744]/55 shadow-[0_0_14px_rgba(255,23,68,0.26)]'
          }`}
        >
          {/* Animated Top Red Laser Filament */}
          <span className="neon-laser-bar absolute top-0 left-0 right-0 pointer-events-none" aria-hidden="true" />

          {/* Crisp White Corner Reticle Brackets */}
          <span aria-hidden="true" className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-white/85 rounded-tl-sm pointer-events-none" />
          <span aria-hidden="true" className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-white/85 rounded-tr-sm pointer-events-none" />
          <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#ff1744] rounded-bl-sm pointer-events-none" />
          <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#ff1744] rounded-br-sm pointer-events-none" />

          {/* Center Tracking Reticle */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              style={{
                transform: `translate3d(${lookPip.x}px, ${lookPip.y}px, 0)`,
              }}
              className="flex items-center justify-center transition-transform duration-75"
            >
              <Crosshair
                className={`w-6 h-6 transition-colors ${
                  lookActive
                    ? 'text-[#ff1744] drop-shadow-[0_0_8px_#ff1744]'
                    : 'text-white/55'
                }`}
                strokeWidth={1.6}
              />
            </div>
          </div>

          <div className="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1.5 pointer-events-none">
            <span className="text-[8.5px] font-bold tracking-[0.14em] uppercase text-white/75">
              AIM · FREELOOK
            </span>
          </div>
        </div>
        <span className="text-[9px] font-semibold tracking-[0.14em] uppercase text-white/80 whitespace-nowrap">
          DRAG TO LOOK
        </span>
      </div>
    </>
  );
};
