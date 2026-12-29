// Isolated Fun Testing Facade / Circuit-Breaker Controller.
// Guarantees zero side effects when OFF, and auto-disables gracefully if any GPU/driver error occurs.

import * as THREE from 'three';
import { FunTestingBlenderPhysics } from './FunTestingBlenderPhysics';
import { FunTestingFramePacer, type FramePaceDecision } from './FunTestingFramePacer';
import { FunTestingPostFX } from './FunTestingPostFX';
import {
  DEFAULT_FUN_TESTING_CONFIG,
  loadFunTestingConfig,
  sanitizeFunTestingConfig,
  saveFunTestingConfig,
  type FunTestingConfig,
  type FunTestingTelemetry,
} from './types';

export class FunTestingController {
  private config: FunTestingConfig;
  private readonly pacer = new FunTestingFramePacer();
  private readonly blenderPhysics = new FunTestingBlenderPhysics();
  private readonly postFx = new FunTestingPostFX();
  private lastError: string | null = null;
  private lastTelemetry: FunTestingTelemetry = {
    active: false,
    errorMsg: null,
    measuredHz: 60,
    jitterMs: 0,
    droppedCadence: 0,
    simAlpha: 1,
    simSubsteps: 1,
    smoothedDtMs: 16.67,
    thermalGuardActive: false,
    trackedBones: 0,
    wiggleActiveBones: 0,
    softBodyActiveBones: 0,
    rigidActiveBones: 0,
    postFxActive: false,
    postFxWidth: 0,
    postFxHeight: 0,
  };
  private listeners = new Set<(cfg: FunTestingConfig) => void>();

  constructor(initialConfig?: FunTestingConfig) {
    this.config = initialConfig ? sanitizeFunTestingConfig(initialConfig) : loadFunTestingConfig();
  }

  getConfig(): FunTestingConfig {
    return this.config;
  }

  setConfig(next: FunTestingConfig, persist = true): void {
    const prevMaster = this.config.masterEnabled;
    const prevPost = this.config.postFx.enabled;
    const prevAnyPhys =
      this.config.wiggle2.enabled || this.config.softBody.enabled || this.config.rigidBody.enabled;

    this.config = sanitizeFunTestingConfig(next);
    this.lastError = null;

    if (persist) saveFunTestingConfig(this.config);

    const nextAnyPhys =
      this.config.masterEnabled &&
      (this.config.wiggle2.enabled || this.config.softBody.enabled || this.config.rigidBody.enabled);

    if (!this.config.masterEnabled || (prevAnyPhys && !nextAnyPhys)) {
      this.blenderPhysics.resetAllStates();
    }
    if (!this.config.masterEnabled || (prevMaster && !this.config.framePacer.enabled)) {
      this.pacer.reset();
    }
    if (prevPost && (!this.config.masterEnabled || !this.config.postFx.enabled)) {
      this.postFx.dispose();
    }
    this.listeners.forEach((cb) => cb(this.config));
  }

  resetConfig(): FunTestingConfig {
    const clean = sanitizeFunTestingConfig(DEFAULT_FUN_TESTING_CONFIG);
    this.setConfig(clean, true);
    return clean;
  }

  subscribe(cb: (cfg: FunTestingConfig) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  isMasterActive(): boolean {
    return this.config.masterEnabled;
  }

  isFramePacerActive(): boolean {
    return this.config.masterEnabled && this.config.framePacer.enabled;
  }

  isPostFxActive(): boolean {
    return this.config.masterEnabled && this.config.postFx.enabled;
  }

  isAnyBlenderPhysicsActive(): boolean {
    return (
      this.config.masterEnabled &&
      (this.config.wiggle2.enabled || this.config.softBody.enabled || this.config.rigidBody.enabled)
    );
  }

  clearError(): void {
    this.lastError = null;
  }

  private tripCircuitBreaker(feature: string, err: unknown): void {
    const msg = err instanceof Error ? err.message : String(err);
    this.lastError = `${feature}: ${msg}`.slice(0, 120);
    console.warn(`[FunTesting] Auto-disabled ${feature} to protect app stability:`, err);
    if (feature === 'PostFX') {
      this.postFx.dispose();
      this.setConfig({ ...this.config, postFx: { ...this.config.postFx, enabled: false } }, true);
    } else if (feature === 'FramePacer') {
      this.pacer.reset();
      this.setConfig({ ...this.config, framePacer: { ...this.config.framePacer, enabled: false } }, true);
    } else if (feature === 'BlenderPhysics') {
      this.blenderPhysics.resetAllStates();
      this.setConfig(
        {
          ...this.config,
          wiggle2: { ...this.config.wiggle2, enabled: false },
          softBody: { ...this.config.softBody, enabled: false },
          rigidBody: { ...this.config.rigidBody, enabled: false },
        },
        true
      );
    }
  }

  paceFrame(
    rafTsMs: number,
    lastCpuWorkMs: number,
    isExportRecording: boolean
  ): FramePaceDecision | null {
    if (!this.isFramePacerActive()) return null;
    try {
      const dec = this.pacer.evaluate(rafTsMs, lastCpuWorkMs, this.config.framePacer, isExportRecording);
      this.lastTelemetry.measuredHz = dec.measuredHz;
      this.lastTelemetry.jitterMs = dec.jitterMs;
      this.lastTelemetry.droppedCadence = dec.droppedCadence;
      this.lastTelemetry.simAlpha = dec.simAlpha;
      this.lastTelemetry.simSubsteps = dec.simSubsteps;
      this.lastTelemetry.thermalGuardActive = dec.thermalGuardActive;
      this.lastTelemetry.smoothedDtMs = this.pacer.getSnapshot().smoothedDtMs;
      return dec;
    } catch (err) {
      this.tripCircuitBreaker('FramePacer', err);
      return null;
    }
  }

  stepPhysicsAfterPose(roots: THREE.Object3D[], dtSec: number, floorY = 0): void {
    if (!this.isAnyBlenderPhysicsActive()) return;
    try {
      this.blenderPhysics.stepCharacters(roots, dtSec, this.config, floorY);
      const st = this.blenderPhysics.getStats();
      this.lastTelemetry.trackedBones = st.trackedBones;
      this.lastTelemetry.wiggleActiveBones = st.wiggleActiveBones;
      this.lastTelemetry.softBodyActiveBones = st.softBodyActiveBones;
      this.lastTelemetry.rigidActiveBones = st.rigidActiveBones;
    } catch (err) {
      this.tripCircuitBreaker('BlenderPhysics', err);
    }
  }

  renderWithPostFX(
    renderer: THREE.WebGLRenderer,
    renderSceneToTarget: (target: THREE.WebGLRenderTarget) => boolean,
    timeSec: number,
    isSoftwareGl: boolean
  ): boolean {
    if (!this.isPostFxActive() || isSoftwareGl) return false;
    try {
      this.postFx.renderFrame(renderer, renderSceneToTarget, this.config.postFx, timeSec);
      const sz = this.postFx.getSize();
      this.lastTelemetry.postFxActive = true;
      this.lastTelemetry.postFxWidth = sz.width;
      this.lastTelemetry.postFxHeight = sz.height;
      return true;
    } catch (err) {
      this.tripCircuitBreaker('PostFX', err);
      return false;
    }
  }

  getTelemetry(): FunTestingTelemetry {
    this.lastTelemetry.active = this.config.masterEnabled;
    this.lastTelemetry.errorMsg = this.lastError;
    this.lastTelemetry.postFxActive = this.isPostFxActive();
    return { ...this.lastTelemetry };
  }

  onContextLost(): void {
    this.postFx.dispose();
  }

  onContextRestored(): void {
    this.postFx.dispose();
    this.pacer.reset();
    this.blenderPhysics.resetAllStates();
  }

  resetSimState(): void {
    this.pacer.reset();
    this.blenderPhysics.resetAllStates();
  }

  dispose(): void {
    this.postFx.dispose();
    this.blenderPhysics.resetAllStates();
    this.pacer.reset();
    this.listeners.clear();
  }
}
