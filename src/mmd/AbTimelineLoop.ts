// Isolated, zero-GC A-B Timeline Loop & Hold-to-Step Scrubber Controller.
// Designed for deterministic mobile playback when tuning physics, camera, or lighting.

export type AbSnapMode = 'off' | 'frame' | 'quarter_sec' | 'half_sec' | 'one_sec';

export interface AbLoopConfig {
  // Basic
  enabled: boolean;
  pointA: number;
  pointB: number;
  playbackRateOverride: number; // 0 = follow global speed, otherwise 0.25 - 2.0
  snapMode: AbSnapMode;
  holdRepeatDelayMs: number;
  // Advanced
  holdRepeatRateHz: number;
  holdStepFrames: number;
  loopCrossfadeSec: number;
  resetPhysicsOnLoop: boolean;
  autoSeekToAOnEnable: boolean;
  minSpanSec: number;
  edgePaddingFrames: number;
  showMarkersOnFreeView: boolean;
  nudgeStepSec: number;
  pingPongMode: boolean;
}

export interface AbLoopBounds {
  active: boolean;
  start: number;
  end: number;
  span: number;
}

export interface AbLoopStepResult {
  time: number;
  wrapped: boolean;
  flippedDirection: boolean;
}

export const AB_LOOP_STORAGE_KEY = 'mmd_studio_ab_loop_v1';

export const DEFAULT_AB_LOOP_CONFIG: AbLoopConfig = {
  enabled: false,
  pointA: 0,
  pointB: 4,
  playbackRateOverride: 0,
  snapMode: 'frame',
  holdRepeatDelayMs: 280,
  holdRepeatRateHz: 12,
  holdStepFrames: 1,
  loopCrossfadeSec: 0.14,
  resetPhysicsOnLoop: false,
  autoSeekToAOnEnable: false,
  minSpanSec: 0.25,
  edgePaddingFrames: 0,
  showMarkersOnFreeView: true,
  nudgeStepSec: 0.1,
  pingPongMode: false,
};

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return n < min ? min : n > max ? max : n;
}

function clampBool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

const VALID_SNAP_MODES: readonly AbSnapMode[] = [
  'off',
  'frame',
  'quarter_sec',
  'half_sec',
  'one_sec',
];

export function sanitizeAbLoopConfig(raw: unknown): AbLoopConfig {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const snapMode = VALID_SNAP_MODES.includes(r.snapMode as AbSnapMode)
    ? (r.snapMode as AbSnapMode)
    : DEFAULT_AB_LOOP_CONFIG.snapMode;
  const minSpanSec = clampNum(r.minSpanSec, DEFAULT_AB_LOOP_CONFIG.minSpanSec, 0.1, 5.0);
  const pointA = Math.max(0, clampNum(r.pointA, DEFAULT_AB_LOOP_CONFIG.pointA, 0, 36000));
  const rawB = Math.max(0, clampNum(r.pointB, DEFAULT_AB_LOOP_CONFIG.pointB, 0, 36000));
  const pointB = rawB > pointA + minSpanSec ? rawB : pointA + Math.max(minSpanSec, 0.5);

  const rawRate = clampNum(r.playbackRateOverride, DEFAULT_AB_LOOP_CONFIG.playbackRateOverride, 0, 2.0);
  const playbackRateOverride = rawRate > 0 ? Math.max(0.25, Math.min(2.0, rawRate)) : 0;

  return {
    enabled: clampBool(r.enabled, DEFAULT_AB_LOOP_CONFIG.enabled),
    pointA,
    pointB,
    playbackRateOverride,
    snapMode,
    holdRepeatDelayMs: Math.round(clampNum(r.holdRepeatDelayMs, DEFAULT_AB_LOOP_CONFIG.holdRepeatDelayMs, 140, 800)),
    holdRepeatRateHz: Math.round(clampNum(r.holdRepeatRateHz, DEFAULT_AB_LOOP_CONFIG.holdRepeatRateHz, 3, 30)),
    holdStepFrames: Math.round(clampNum(r.holdStepFrames, DEFAULT_AB_LOOP_CONFIG.holdStepFrames, 1, 15)),
    loopCrossfadeSec: clampNum(r.loopCrossfadeSec, DEFAULT_AB_LOOP_CONFIG.loopCrossfadeSec, 0, 0.5),
    resetPhysicsOnLoop: clampBool(r.resetPhysicsOnLoop, DEFAULT_AB_LOOP_CONFIG.resetPhysicsOnLoop),
    autoSeekToAOnEnable: clampBool(r.autoSeekToAOnEnable, DEFAULT_AB_LOOP_CONFIG.autoSeekToAOnEnable),
    minSpanSec,
    edgePaddingFrames: Math.round(clampNum(r.edgePaddingFrames, DEFAULT_AB_LOOP_CONFIG.edgePaddingFrames, 0, 30)),
    showMarkersOnFreeView: clampBool(r.showMarkersOnFreeView, DEFAULT_AB_LOOP_CONFIG.showMarkersOnFreeView),
    nudgeStepSec: clampNum(r.nudgeStepSec, DEFAULT_AB_LOOP_CONFIG.nudgeStepSec, 0.033, 2.0),
    pingPongMode: clampBool(r.pingPongMode, DEFAULT_AB_LOOP_CONFIG.pingPongMode),
  };
}

export function snapAbTime(timeSec: number, mode: AbSnapMode, durationSec: number): number {
  const safeDur = Math.max(0.1, Number.isFinite(durationSec) ? durationSec : 8);
  const clamped = Math.max(0, Math.min(safeDur, Number.isFinite(timeSec) ? timeSec : 0));
  switch (mode) {
    case 'frame':
      return Math.round(clamped * 30) / 30;
    case 'quarter_sec':
      return Math.round(clamped * 4) / 4;
    case 'half_sec':
      return Math.round(clamped * 2) / 2;
    case 'one_sec':
      return Math.round(clamped);
    case 'off':
    default:
      return clamped;
  }
}

export function loadAbLoopConfig(): AbLoopConfig {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_AB_LOOP_CONFIG };
    const raw = localStorage.getItem(AB_LOOP_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AB_LOOP_CONFIG };
    return sanitizeAbLoopConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_AB_LOOP_CONFIG };
  }
}

export function saveAbLoopConfig(cfg: AbLoopConfig): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(AB_LOOP_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore private mode / quota errors
  }
}

export class AbTimelineLoopController {
  private config: AbLoopConfig = { ...DEFAULT_AB_LOOP_CONFIG };
  private pingPongDir: 1 | -1 = 1;
  private readonly boundsScratch: AbLoopBounds = { active: false, start: 0, end: 0, span: 0 };
  private readonly stepScratch: AbLoopStepResult = { time: 0, wrapped: false, flippedDirection: false };

  setConfig(next: AbLoopConfig): void {
    const sanitized = sanitizeAbLoopConfig(next);
    if (!sanitized.enabled || !sanitized.pingPongMode) {
      this.pingPongDir = 1;
    }
    this.config = sanitized;
  }

  getConfig(): AbLoopConfig {
    return this.config;
  }

  getDirection(): 1 | -1 {
    return this.config.enabled && this.config.pingPongMode ? this.pingPongDir : 1;
  }

  resetDirection(): void {
    this.pingPongDir = 1;
  }

  getPlaybackRateMultiplier(globalSpeed: number): number {
    if (!this.config.enabled || this.config.playbackRateOverride <= 0) {
      return globalSpeed;
    }
    return this.config.playbackRateOverride;
  }

  computeBounds(durationSec: number): AbLoopBounds {
    const out = this.boundsScratch;
    const dur = Math.max(0.1, Number.isFinite(durationSec) ? durationSec : 8);
    if (!this.config.enabled) {
      out.active = false;
      out.start = 0;
      out.end = dur;
      out.span = dur;
      return out;
    }
    const padSec = this.config.edgePaddingFrames / 30;
    const minSpan = Math.min(dur, Math.max(0.1, this.config.minSpanSec));
    let a = Math.max(0, Math.min(dur - minSpan, this.config.pointA));
    let b = Math.max(a + minSpan, Math.min(dur, this.config.pointB));
    if (padSec > 0 && b - a > padSec * 2 + minSpan) {
      a += padSec;
      b -= padSec;
    }
    out.active = b > a + 0.01;
    out.start = a;
    out.end = b;
    out.span = Math.max(0.05, b - a);
    return out;
  }

  isActive(durationSec: number): boolean {
    return this.computeBounds(durationSec).active;
  }

  /**
   * Advances time inside the active A-B window without heap allocations.
   */
  advance(currentTime: number, deltaSec: number, durationSec: number): AbLoopStepResult {
    const out = this.stepScratch;
    out.wrapped = false;
    out.flippedDirection = false;
    const bounds = this.computeBounds(durationSec);
    if (!bounds.active) {
      out.time = currentTime + deltaSec;
      return out;
    }

    const start = bounds.start;
    const end = bounds.end;
    const span = bounds.span;

    if (this.config.pingPongMode) {
      let next = currentTime + deltaSec * this.pingPongDir;
      if (next >= end) {
        const overshoot = next - end;
        next = Math.max(start, end - (overshoot % span));
        this.pingPongDir = -1;
        out.wrapped = true;
        out.flippedDirection = true;
      } else if (next <= start) {
        const undershoot = start - next;
        next = Math.min(end, start + (undershoot % span));
        this.pingPongDir = 1;
        out.wrapped = true;
        out.flippedDirection = true;
      }
      out.time = next;
      return out;
    }

    let next = currentTime + deltaSec;
    if (next >= end) {
      const overshoot = (next - start) % span;
      next = start + overshoot;
      out.wrapped = true;
    } else if (next < start) {
      next = start;
      out.wrapped = true;
    }
    out.time = next;
    return out;
  }
}
