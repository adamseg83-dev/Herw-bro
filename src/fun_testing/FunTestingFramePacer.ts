// Isolated Experimental Frame Pacer — inspired by Android AGDK Swappy & fixed-timestep accumulator.
// Zero allocations per frame (pre-allocated Float64Array ring buffers).

import type { FunTestingFramePacerConfig } from './types';

export interface FramePaceDecision {
  shouldRender: boolean;
  /** Filtered delta time in seconds for smooth motion & shaders */
  dtSec: number;
  /** Interpolation alpha [0..1] from fixed-timestep accumulator */
  simAlpha: number;
  /** Number of fixed simulation ticks consumed this frame */
  simSubsteps: number;
  /** Active display refresh estimate in Hz */
  measuredHz: number;
  /** Robust MAD jitter estimate in ms */
  jitterMs: number;
  /** True when thermal guard recommends gentler cadence */
  thermalGuardActive: boolean;
  /** Cadence skips detected in current measurement window */
  droppedCadence: number;
}

const RING_SIZE = 32;

export class FunTestingFramePacer {
  private readonly rawIntervals = new Float64Array(RING_SIZE);
  private readonly sortScratch = new Float64Array(RING_SIZE);
  private ringIdx = 0;
  private ringCount = 0;

  private lastRafMs = 0;
  private gridAnchorMs = 0;
  private lastPresentedMs = 0;
  private smoothedDtMs = 16.667;
  private simAccumulatorMs = 0;
  private measuredHz = 60;
  private jitterMs = 0;
  private droppedCadence = 0;
  private thermalCooldown = 0;
  private thermalActive = false;

  reset(): void {
    this.ringIdx = 0;
    this.ringCount = 0;
    this.lastRafMs = 0;
    this.gridAnchorMs = 0;
    this.lastPresentedMs = 0;
    this.smoothedDtMs = 16.667;
    this.simAccumulatorMs = 0;
    this.droppedCadence = 0;
    this.thermalCooldown = 0;
    this.thermalActive = false;
  }

  private estimateMedianIntervalMs(): number {
    const n = this.ringCount;
    if (n === 0) return 16.667;
    for (let i = 0; i < n; i++) {
      this.sortScratch[i] = this.rawIntervals[i];
    }
    // Simple insertion sort on tiny <=32 array (zero allocations, cache-local)
    for (let i = 1; i < n; i++) {
      const key = this.sortScratch[i];
      let j = i - 1;
      while (j >= 0 && this.sortScratch[j] > key) {
        this.sortScratch[j + 1] = this.sortScratch[j];
        j--;
      }
      this.sortScratch[j + 1] = key;
    }
    return this.sortScratch[n >> 1];
  }

  private computeMadJitterMs(medianMs: number): number {
    const n = this.ringCount;
    if (n < 4) return 0;
    for (let i = 0; i < n; i++) {
      this.sortScratch[i] = Math.abs(this.rawIntervals[i] - medianMs);
    }
    for (let i = 1; i < n; i++) {
      const key = this.sortScratch[i];
      let j = i - 1;
      while (j >= 0 && this.sortScratch[j] > key) {
        this.sortScratch[j + 1] = this.sortScratch[j];
        j--;
      }
      this.sortScratch[j + 1] = key;
    }
    // Scale MAD by 1.4826 for Gaussian-equivalent sigma
    return this.sortScratch[n >> 1] * 1.4826;
  }

  private snapRefreshHz(rawHz: number): number {
    if (rawHz >= 108) return 120;
    if (rawHz >= 80) return 90;
    if (rawHz >= 54) return 60;
    if (rawHz >= 40) return 45;
    if (rawHz >= 25) return 30;
    return 24;
  }

  /**
   * Called at the start of every rAF callback. Returns whether this frame should render
   * and supplies jitter-filtered delta + fixed-timestep interpolation alpha.
   */
  evaluate(
    rafTsMs: number,
    lastCpuWorkMs: number,
    cfg: FunTestingFramePacerConfig,
    isExportRecording: boolean
  ): FramePaceDecision {
    const nowMs = Number.isFinite(rafTsMs) && rafTsMs > 0 ? rafTsMs : performance.now();

    if (this.lastRafMs <= 0) {
      this.lastRafMs = nowMs;
      this.gridAnchorMs = nowMs;
      this.lastPresentedMs = nowMs;
      return {
        shouldRender: true,
        dtSec: 1 / 60,
        simAlpha: 0,
        simSubsteps: 1,
        measuredHz: this.measuredHz,
        jitterMs: 0,
        thermalGuardActive: false,
        droppedCadence: 0,
      };
    }

    const rawDeltaMs = Math.max(0.5, nowMs - this.lastRafMs);
    this.lastRafMs = nowMs;

    // Record display interval (ignore tab-background pauses >250ms)
    if (rawDeltaMs < 250) {
      this.rawIntervals[this.ringIdx] = rawDeltaMs;
      this.ringIdx = (this.ringIdx + 1) % RING_SIZE;
      if (this.ringCount < RING_SIZE) this.ringCount++;

      const medianMs = this.estimateMedianIntervalMs();
      this.jitterMs = this.computeMadJitterMs(medianMs);
      const rawHz = 1000 / Math.max(4, medianMs);
      this.measuredHz = cfg.displayHzSnap ? this.snapRefreshHz(rawHz) : Math.round(rawHz);
    }

    if (isExportRecording || cfg.mode === 'native_pass') {
      const clampedMs = Math.min(rawDeltaMs, cfg.spiralClampMs);
      return {
        shouldRender: true,
        dtSec: clampedMs * 0.001,
        simAlpha: 1,
        simSubsteps: 1,
        measuredHz: this.measuredHz,
        jitterMs: this.jitterMs,
        thermalGuardActive: false,
        droppedCadence: this.droppedCadence,
      };
    }

    // Thermal guard hysteresis (prevents FPS oscillation between 60 and 30)
    if (cfg.mode === 'adaptive_drop') {
      if (lastCpuWorkMs > cfg.thermalGuardMs) {
        this.thermalActive = true;
        this.thermalCooldown = cfg.recoveryFrames;
      } else if (this.thermalCooldown > 0) {
        this.thermalCooldown--;
        if (this.thermalCooldown === 0) {
          this.thermalActive = false;
        }
      }
    } else {
      this.thermalActive = false;
      this.thermalCooldown = 0;
    }

    const effectiveTargetFps = this.thermalActive
      ? Math.max(24, Math.min(cfg.targetFps, Math.round(this.measuredHz * 0.5)))
      : cfg.targetFps;

    const targetIntervalMs = 1000 / Math.max(15, effectiveTargetFps);

    // Phase-locked Swappy cadence gate (skipped when target >= display Hz)
    if (
      (cfg.mode === 'swappy_grid' || cfg.mode === 'adaptive_drop') &&
      effectiveTargetFps < this.measuredHz - 2
    ) {
      const marginMs = Math.min(9.5, targetIntervalMs * cfg.vsyncMarginPct);
      const elapsed = nowMs - this.gridAnchorMs;
      if (elapsed < targetIntervalMs - marginMs) {
        return {
          shouldRender: false,
          dtSec: 0,
          simAlpha: this.simAccumulatorMs / Math.max(4, 1000 / cfg.fixedSimHz),
          simSubsteps: 0,
          measuredHz: this.measuredHz,
          jitterMs: this.jitterMs,
          thermalGuardActive: this.thermalActive,
          droppedCadence: this.droppedCadence,
        };
      }
      // Advance grid phase cleanly without cascading missed-vsync skips
      if (elapsed > targetIntervalMs * cfg.phaseResetRatio) {
        this.gridAnchorMs = nowMs;
        this.droppedCadence = Math.min(999, this.droppedCadence + 1);
      } else {
        this.gridAnchorMs = Math.min(nowMs, this.gridAnchorMs + targetIntervalMs);
      }
    } else {
      this.gridAnchorMs = nowMs;
    }

    const presentDeltaMs = Math.max(1, nowMs - this.lastPresentedMs);
    this.lastPresentedMs = nowMs;

    // Outlier rejection for spikes caused by Android Chrome GC / SurfaceFlinger jitter
    let filteredMs = Math.min(presentDeltaMs, cfg.spiralClampMs);
    if (cfg.outlierRejectEnabled && this.ringCount >= 6) {
      const dev = Math.abs(filteredMs - this.smoothedDtMs);
      if (dev > cfg.jitterThresholdMs && filteredMs < cfg.spiralClampMs * 0.9) {
        const clamped =
          this.smoothedDtMs + Math.sign(filteredMs - this.smoothedDtMs) * cfg.jitterThresholdMs;
        filteredMs = clamped * 0.6 + filteredMs * 0.4;
      }
    }

    const alphaEma = 1 - Math.max(0.0, Math.min(0.85, cfg.deltaSmoothing));
    if (cfg.mode === 'smooth_ema' || cfg.deltaSmoothing > 0.001) {
      this.smoothedDtMs += (filteredMs - this.smoothedDtMs) * Math.max(0.15, alphaEma);
    } else {
      this.smoothedDtMs = filteredMs;
    }

    const finalDtMs = Math.max(4.0, Math.min(cfg.spiralClampMs, this.smoothedDtMs));

    // Fixed-timestep accumulator with spiral-of-death cap
    const fixedStepMs = 1000 / Math.max(30, cfg.fixedSimHz);
    this.simAccumulatorMs = Math.min(this.simAccumulatorMs + finalDtMs, fixedStepMs * 4);
    let substeps = 0;
    while (this.simAccumulatorMs >= fixedStepMs && substeps < 4) {
      this.simAccumulatorMs -= fixedStepMs;
      substeps++;
    }
    const rawAlpha = this.simAccumulatorMs / fixedStepMs;
    const simAlpha = rawAlpha * cfg.interpolationBlend + (1 - cfg.interpolationBlend);

    return {
      shouldRender: true,
      dtSec: finalDtMs * 0.001,
      simAlpha,
      simSubsteps: substeps,
      measuredHz: this.measuredHz,
      jitterMs: this.jitterMs,
      thermalGuardActive: this.thermalActive,
      droppedCadence: this.droppedCadence,
    };
  }

  getSnapshot() {
    return {
      measuredHz: this.measuredHz,
      jitterMs: this.jitterMs,
      droppedCadence: this.droppedCadence,
      smoothedDtMs: this.smoothedDtMs,
      thermalGuardActive: this.thermalActive,
    };
  }
}
