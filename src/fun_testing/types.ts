// Isolated Fun Testing Module — Types, Production Defaults, and Sanitizers.
// Deleting src/fun_testing/ and its single hook removes every Fun Testing feature cleanly.

export type FunTestingPacingMode =
  | 'swappy_grid'
  | 'smooth_ema'
  | 'adaptive_drop'
  | 'native_pass';

export type FunTestingAgxLook = 'base' | 'punchy' | 'golden' | 'cool_cinema';

export type FunTestingBoneTarget = 'all' | 'hair' | 'skirt' | 'cape' | 'tail' | 'accessory';

export interface FunTestingPostFxConfig {
  enabled: boolean;
  // Basic
  agxEnabled: boolean;
  agxLook: FunTestingAgxLook;
  exposure: number;
  casSharpness: number;
  microContrast: number;
  vignetteStrength: number;
  // Optical & Film
  halationStrength: number;
  halationThreshold: number;
  halationSpread: number;
  anamorphicStrength: number;
  anamorphicLength: number;
  chromaticAberration: number;
  grainAmount: number;
  grainSize: number;
  // Advanced Color Science
  agxContrast: number;
  agxSaturation: number;
  agxPower: number;
  whiteBalanceTemp: number;
  whiteBalanceTint: number;
  vibrance: number;
  splitToneShadowTint: number;
  splitToneHighlightTint: number;
  vignetteSoftness: number;
  letterboxAmount: number;
  halfResOptics: boolean;
}

export interface FunTestingFramePacerConfig {
  enabled: boolean;
  // Basic
  mode: FunTestingPacingMode;
  targetFps: number;
  displayHzSnap: boolean;
  fixedSimHz: number;
  interpolationBlend: number;
  // Advanced
  vsyncMarginPct: number;
  spiralClampMs: number;
  jitterThresholdMs: number;
  phaseResetRatio: number;
  thermalGuardMs: number;
  recoveryFrames: number;
  deltaSmoothing: number;
  outlierRejectEnabled: boolean;
}

export interface FunTestingWiggle2Config {
  enabled: boolean;
  // Basic
  blendWeight: number;
  stiffness: number;
  damping: number;
  gravity: number;
  mass: number;
  windStrength: number;
  // Advanced
  windTurbulence: number;
  windSpeed: number;
  windDirectionDeg: number;
  chainIterations: number;
  stretch: number;
  linearInertia: number;
  angularInertia: number;
  bounce: number;
  coneLimitDeg: number;
  airDrag: number;
  pinBlend: number;
  targets: Record<FunTestingBoneTarget, boolean>;
}

export interface FunTestingSoftBodyConfig {
  enabled: boolean;
  // Basic
  blendWeight: number;
  goalStiffness: number;
  goalDamping: number;
  mass: number;
  edgeStiffness: number;
  edgeBending: number;
  // Advanced
  goalFriction: number;
  aeroDrag: number;
  gravity: number;
  pushPullBias: number;
  solverSubsteps: number;
  velocityLimit: number;
  settleThreshold: number;
  chainCoherence: number;
  targets: Record<FunTestingBoneTarget, boolean>;
}

export interface FunTestingRigidBodyConfig {
  enabled: boolean;
  // Basic
  blendWeight: number;
  linearDamping: number;
  angularDamping: number;
  gravityScale: number;
  restitution: number;
  friction: number;
  // Advanced
  floorContactEnabled: boolean;
  floorMargin: number;
  twistConstraint: number;
  impulseSensitivity: number;
  inertiaScale: number;
  maxLinearVel: number;
  maxAngularVel: number;
  solverIterations: number;
  targets: Record<FunTestingBoneTarget, boolean>;
}

export interface FunTestingConfig {
  masterEnabled: boolean;
  postFx: FunTestingPostFxConfig;
  framePacer: FunTestingFramePacerConfig;
  wiggle2: FunTestingWiggle2Config;
  softBody: FunTestingSoftBodyConfig;
  rigidBody: FunTestingRigidBodyConfig;
}

export interface FunTestingTelemetry {
  active: boolean;
  errorMsg: string | null;
  measuredHz: number;
  jitterMs: number;
  droppedCadence: number;
  simAlpha: number;
  simSubsteps: number;
  smoothedDtMs: number;
  thermalGuardActive: boolean;
  trackedBones: number;
  wiggleActiveBones: number;
  softBodyActiveBones: number;
  rigidActiveBones: number;
  postFxActive: boolean;
  postFxWidth: number;
  postFxHeight: number;
}

export const FUN_TESTING_STORAGE_KEY = 'mmd_fun_testing_v1';

export const DEFAULT_FUN_BONE_TARGETS: Record<FunTestingBoneTarget, boolean> = {
  all: false,
  hair: true,
  skirt: true,
  cape: true,
  tail: true,
  accessory: true,
};

export const DEFAULT_FUN_POST_FX: FunTestingPostFxConfig = {
  enabled: true,
  agxEnabled: true,
  agxLook: 'punchy',
  exposure: 0.98,
  casSharpness: 0.28,
  microContrast: 0.16,
  vignetteStrength: 0.18,
  halationStrength: 0.14,
  halationThreshold: 0.86,
  halationSpread: 1.8,
  anamorphicStrength: 0.08,
  anamorphicLength: 2.2,
  chromaticAberration: 0.0012,
  grainAmount: 0.018,
  grainSize: 1.15,
  agxContrast: 1.06,
  agxSaturation: 1.04,
  agxPower: 1.02,
  whiteBalanceTemp: 0.0,
  whiteBalanceTint: 0.0,
  vibrance: 0.08,
  splitToneShadowTint: 0.06,
  splitToneHighlightTint: 0.05,
  vignetteSoftness: 0.62,
  letterboxAmount: 0.0,
  halfResOptics: true,
};

export const DEFAULT_FUN_FRAME_PACER: FunTestingFramePacerConfig = {
  enabled: false,
  mode: 'swappy_grid',
  targetFps: 60,
  displayHzSnap: true,
  fixedSimHz: 60,
  interpolationBlend: 1.0,
  vsyncMarginPct: 0.24,
  spiralClampMs: 50,
  jitterThresholdMs: 3.5,
  phaseResetRatio: 1.45,
  thermalGuardMs: 22.0,
  recoveryFrames: 18,
  deltaSmoothing: 0.28,
  outlierRejectEnabled: true,
};

export const DEFAULT_FUN_WIGGLE2: FunTestingWiggle2Config = {
  enabled: false,
  blendWeight: 0.72,
  stiffness: 0.42,
  damping: 0.34,
  gravity: 0.35,
  mass: 1.0,
  windStrength: 0.16,
  windTurbulence: 0.25,
  windSpeed: 1.15,
  windDirectionDeg: 20,
  chainIterations: 3,
  stretch: 0.0,
  linearInertia: 0.65,
  angularInertia: 0.52,
  bounce: 0.12,
  coneLimitDeg: 38,
  airDrag: 0.22,
  pinBlend: 0.08,
  targets: { ...DEFAULT_FUN_BONE_TARGETS },
};

export const DEFAULT_FUN_SOFT_BODY: FunTestingSoftBodyConfig = {
  enabled: false,
  blendWeight: 0.68,
  goalStiffness: 0.48,
  goalDamping: 0.36,
  mass: 1.0,
  edgeStiffness: 0.62,
  edgeBending: 0.42,
  goalFriction: 0.24,
  aeroDrag: 0.2,
  gravity: 0.3,
  pushPullBias: 0.0,
  solverSubsteps: 2,
  velocityLimit: 6.5,
  settleThreshold: 0.002,
  chainCoherence: 0.45,
  targets: { ...DEFAULT_FUN_BONE_TARGETS },
};

export const DEFAULT_FUN_RIGID_BODY: FunTestingRigidBodyConfig = {
  enabled: false,
  blendWeight: 0.55,
  linearDamping: 0.28,
  angularDamping: 0.35,
  gravityScale: 0.4,
  restitution: 0.18,
  friction: 0.45,
  floorContactEnabled: true,
  floorMargin: 0.02,
  twistConstraint: 0.65,
  impulseSensitivity: 0.62,
  inertiaScale: 1.0,
  maxLinearVel: 5.5,
  maxAngularVel: 6.0,
  solverIterations: 3,
  targets: { ...DEFAULT_FUN_BONE_TARGETS },
};

export const DEFAULT_FUN_TESTING_CONFIG: FunTestingConfig = {
  masterEnabled: false,
  postFx: { ...DEFAULT_FUN_POST_FX },
  framePacer: { ...DEFAULT_FUN_FRAME_PACER },
  wiggle2: { ...DEFAULT_FUN_WIGGLE2, targets: { ...DEFAULT_FUN_BONE_TARGETS } },
  softBody: { ...DEFAULT_FUN_SOFT_BODY, targets: { ...DEFAULT_FUN_BONE_TARGETS } },
  rigidBody: { ...DEFAULT_FUN_RIGID_BODY, targets: { ...DEFAULT_FUN_BONE_TARGETS } },
};

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return n < min ? min : n > max ? max : n;
}

function clampBool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function sanitizeTargets(
  raw: unknown,
  fallback: Record<FunTestingBoneTarget, boolean>
): Record<FunTestingBoneTarget, boolean> {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    all: clampBool(r.all, fallback.all),
    hair: clampBool(r.hair, fallback.hair),
    skirt: clampBool(r.skirt, fallback.skirt),
    cape: clampBool(r.cape, fallback.cape),
    tail: clampBool(r.tail, fallback.tail),
    accessory: clampBool(r.accessory, fallback.accessory),
  };
}

export function sanitizeFunTestingConfig(raw: unknown): FunTestingConfig {
  const root = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rp = (root.postFx && typeof root.postFx === 'object' ? root.postFx : {}) as Record<string, unknown>;
  const rf = (root.framePacer && typeof root.framePacer === 'object' ? root.framePacer : {}) as Record<string, unknown>;
  const rw = (root.wiggle2 && typeof root.wiggle2 === 'object' ? root.wiggle2 : {}) as Record<string, unknown>;
  const rs = (root.softBody && typeof root.softBody === 'object' ? root.softBody : {}) as Record<string, unknown>;
  const rr = (root.rigidBody && typeof root.rigidBody === 'object' ? root.rigidBody : {}) as Record<string, unknown>;

  const validLooks: FunTestingAgxLook[] = ['base', 'punchy', 'golden', 'cool_cinema'];
  const agxLook = validLooks.includes(rp.agxLook as FunTestingAgxLook)
    ? (rp.agxLook as FunTestingAgxLook)
    : DEFAULT_FUN_POST_FX.agxLook;

  const validModes: FunTestingPacingMode[] = ['swappy_grid', 'smooth_ema', 'adaptive_drop', 'native_pass'];
  const mode = validModes.includes(rf.mode as FunTestingPacingMode)
    ? (rf.mode as FunTestingPacingMode)
    : DEFAULT_FUN_FRAME_PACER.mode;

  return {
    masterEnabled: clampBool(root.masterEnabled, DEFAULT_FUN_TESTING_CONFIG.masterEnabled),
    postFx: {
      enabled: clampBool(rp.enabled, DEFAULT_FUN_POST_FX.enabled),
      agxEnabled: clampBool(rp.agxEnabled, DEFAULT_FUN_POST_FX.agxEnabled),
      agxLook,
      exposure: clampNum(rp.exposure, DEFAULT_FUN_POST_FX.exposure, 0.4, 2.2),
      casSharpness: clampNum(rp.casSharpness, DEFAULT_FUN_POST_FX.casSharpness, 0.0, 1.0),
      microContrast: clampNum(rp.microContrast, DEFAULT_FUN_POST_FX.microContrast, 0.0, 0.65),
      vignetteStrength: clampNum(rp.vignetteStrength, DEFAULT_FUN_POST_FX.vignetteStrength, 0.0, 0.85),
      halationStrength: clampNum(rp.halationStrength, DEFAULT_FUN_POST_FX.halationStrength, 0.0, 0.75),
      halationThreshold: clampNum(rp.halationThreshold, DEFAULT_FUN_POST_FX.halationThreshold, 0.45, 1.35),
      halationSpread: clampNum(rp.halationSpread, DEFAULT_FUN_POST_FX.halationSpread, 0.6, 4.0),
      anamorphicStrength: clampNum(rp.anamorphicStrength, DEFAULT_FUN_POST_FX.anamorphicStrength, 0.0, 0.6),
      anamorphicLength: clampNum(rp.anamorphicLength, DEFAULT_FUN_POST_FX.anamorphicLength, 0.8, 5.0),
      chromaticAberration: clampNum(rp.chromaticAberration, DEFAULT_FUN_POST_FX.chromaticAberration, 0.0, 0.008),
      grainAmount: clampNum(rp.grainAmount, DEFAULT_FUN_POST_FX.grainAmount, 0.0, 0.1),
      grainSize: clampNum(rp.grainSize, DEFAULT_FUN_POST_FX.grainSize, 0.5, 2.5),
      agxContrast: clampNum(rp.agxContrast, DEFAULT_FUN_POST_FX.agxContrast, 0.75, 1.45),
      agxSaturation: clampNum(rp.agxSaturation, DEFAULT_FUN_POST_FX.agxSaturation, 0.5, 1.65),
      agxPower: clampNum(rp.agxPower, DEFAULT_FUN_POST_FX.agxPower, 0.7, 1.35),
      whiteBalanceTemp: clampNum(rp.whiteBalanceTemp, DEFAULT_FUN_POST_FX.whiteBalanceTemp, -0.5, 0.5),
      whiteBalanceTint: clampNum(rp.whiteBalanceTint, DEFAULT_FUN_POST_FX.whiteBalanceTint, -0.5, 0.5),
      vibrance: clampNum(rp.vibrance, DEFAULT_FUN_POST_FX.vibrance, -0.4, 0.65),
      splitToneShadowTint: clampNum(rp.splitToneShadowTint, DEFAULT_FUN_POST_FX.splitToneShadowTint, 0.0, 0.4),
      splitToneHighlightTint: clampNum(rp.splitToneHighlightTint, DEFAULT_FUN_POST_FX.splitToneHighlightTint, 0.0, 0.4),
      vignetteSoftness: clampNum(rp.vignetteSoftness, DEFAULT_FUN_POST_FX.vignetteSoftness, 0.2, 1.0),
      letterboxAmount: clampNum(rp.letterboxAmount, DEFAULT_FUN_POST_FX.letterboxAmount, 0.0, 0.14),
      halfResOptics: clampBool(rp.halfResOptics, DEFAULT_FUN_POST_FX.halfResOptics),
    },
    framePacer: {
      enabled: clampBool(rf.enabled, DEFAULT_FUN_FRAME_PACER.enabled),
      mode,
      targetFps: Math.round(clampNum(rf.targetFps, DEFAULT_FUN_FRAME_PACER.targetFps, 20, 120)),
      displayHzSnap: clampBool(rf.displayHzSnap, DEFAULT_FUN_FRAME_PACER.displayHzSnap),
      fixedSimHz: Math.round(clampNum(rf.fixedSimHz, DEFAULT_FUN_FRAME_PACER.fixedSimHz, 30, 120)),
      interpolationBlend: clampNum(rf.interpolationBlend, DEFAULT_FUN_FRAME_PACER.interpolationBlend, 0.0, 1.0),
      vsyncMarginPct: clampNum(rf.vsyncMarginPct, DEFAULT_FUN_FRAME_PACER.vsyncMarginPct, 0.05, 0.45),
      spiralClampMs: clampNum(rf.spiralClampMs, DEFAULT_FUN_FRAME_PACER.spiralClampMs, 16, 120),
      jitterThresholdMs: clampNum(rf.jitterThresholdMs, DEFAULT_FUN_FRAME_PACER.jitterThresholdMs, 0.5, 16.0),
      phaseResetRatio: clampNum(rf.phaseResetRatio, DEFAULT_FUN_FRAME_PACER.phaseResetRatio, 1.1, 2.5),
      thermalGuardMs: clampNum(rf.thermalGuardMs, DEFAULT_FUN_FRAME_PACER.thermalGuardMs, 12.0, 40.0),
      recoveryFrames: Math.round(clampNum(rf.recoveryFrames, DEFAULT_FUN_FRAME_PACER.recoveryFrames, 4, 60)),
      deltaSmoothing: clampNum(rf.deltaSmoothing, DEFAULT_FUN_FRAME_PACER.deltaSmoothing, 0.0, 0.85),
      outlierRejectEnabled: clampBool(rf.outlierRejectEnabled, DEFAULT_FUN_FRAME_PACER.outlierRejectEnabled),
    },
    wiggle2: {
      enabled: clampBool(rw.enabled, DEFAULT_FUN_WIGGLE2.enabled),
      blendWeight: clampNum(rw.blendWeight, DEFAULT_FUN_WIGGLE2.blendWeight, 0.0, 1.0),
      stiffness: clampNum(rw.stiffness, DEFAULT_FUN_WIGGLE2.stiffness, 0.02, 1.0),
      damping: clampNum(rw.damping, DEFAULT_FUN_WIGGLE2.damping, 0.02, 0.98),
      gravity: clampNum(rw.gravity, DEFAULT_FUN_WIGGLE2.gravity, -1.0, 2.0),
      mass: clampNum(rw.mass, DEFAULT_FUN_WIGGLE2.mass, 0.15, 5.0),
      windStrength: clampNum(rw.windStrength, DEFAULT_FUN_WIGGLE2.windStrength, 0.0, 1.5),
      windTurbulence: clampNum(rw.windTurbulence, DEFAULT_FUN_WIGGLE2.windTurbulence, 0.0, 1.0),
      windSpeed: clampNum(rw.windSpeed, DEFAULT_FUN_WIGGLE2.windSpeed, 0.1, 4.0),
      windDirectionDeg: clampNum(rw.windDirectionDeg, DEFAULT_FUN_WIGGLE2.windDirectionDeg, -180, 180),
      chainIterations: Math.round(clampNum(rw.chainIterations, DEFAULT_FUN_WIGGLE2.chainIterations, 1, 10)),
      stretch: clampNum(rw.stretch, DEFAULT_FUN_WIGGLE2.stretch, 0.0, 0.35),
      linearInertia: clampNum(rw.linearInertia, DEFAULT_FUN_WIGGLE2.linearInertia, 0.0, 1.5),
      angularInertia: clampNum(rw.angularInertia, DEFAULT_FUN_WIGGLE2.angularInertia, 0.0, 1.5),
      bounce: clampNum(rw.bounce, DEFAULT_FUN_WIGGLE2.bounce, 0.0, 0.9),
      coneLimitDeg: clampNum(rw.coneLimitDeg, DEFAULT_FUN_WIGGLE2.coneLimitDeg, 8, 85),
      airDrag: clampNum(rw.airDrag, DEFAULT_FUN_WIGGLE2.airDrag, 0.0, 1.0),
      pinBlend: clampNum(rw.pinBlend, DEFAULT_FUN_WIGGLE2.pinBlend, 0.0, 0.95),
      targets: sanitizeTargets(rw.targets, DEFAULT_FUN_BONE_TARGETS),
    },
    softBody: {
      enabled: clampBool(rs.enabled, DEFAULT_FUN_SOFT_BODY.enabled),
      blendWeight: clampNum(rs.blendWeight, DEFAULT_FUN_SOFT_BODY.blendWeight, 0.0, 1.0),
      goalStiffness: clampNum(rs.goalStiffness, DEFAULT_FUN_SOFT_BODY.goalStiffness, 0.02, 1.0),
      goalDamping: clampNum(rs.goalDamping, DEFAULT_FUN_SOFT_BODY.goalDamping, 0.02, 0.98),
      mass: clampNum(rs.mass, DEFAULT_FUN_SOFT_BODY.mass, 0.15, 5.0),
      edgeStiffness: clampNum(rs.edgeStiffness, DEFAULT_FUN_SOFT_BODY.edgeStiffness, 0.05, 1.0),
      edgeBending: clampNum(rs.edgeBending, DEFAULT_FUN_SOFT_BODY.edgeBending, 0.0, 1.0),
      goalFriction: clampNum(rs.goalFriction, DEFAULT_FUN_SOFT_BODY.goalFriction, 0.0, 1.0),
      aeroDrag: clampNum(rs.aeroDrag, DEFAULT_FUN_SOFT_BODY.aeroDrag, 0.0, 1.0),
      gravity: clampNum(rs.gravity, DEFAULT_FUN_SOFT_BODY.gravity, -1.0, 2.0),
      pushPullBias: clampNum(rs.pushPullBias, DEFAULT_FUN_SOFT_BODY.pushPullBias, -0.5, 0.5),
      solverSubsteps: Math.round(clampNum(rs.solverSubsteps, DEFAULT_FUN_SOFT_BODY.solverSubsteps, 1, 5)),
      velocityLimit: clampNum(rs.velocityLimit, DEFAULT_FUN_SOFT_BODY.velocityLimit, 1.0, 16.0),
      settleThreshold: clampNum(rs.settleThreshold, DEFAULT_FUN_SOFT_BODY.settleThreshold, 0.0, 0.02),
      chainCoherence: clampNum(rs.chainCoherence, DEFAULT_FUN_SOFT_BODY.chainCoherence, 0.0, 1.0),
      targets: sanitizeTargets(rs.targets, DEFAULT_FUN_BONE_TARGETS),
    },
    rigidBody: {
      enabled: clampBool(rr.enabled, DEFAULT_FUN_RIGID_BODY.enabled),
      blendWeight: clampNum(rr.blendWeight, DEFAULT_FUN_RIGID_BODY.blendWeight, 0.0, 1.0),
      linearDamping: clampNum(rr.linearDamping, DEFAULT_FUN_RIGID_BODY.linearDamping, 0.02, 0.98),
      angularDamping: clampNum(rr.angularDamping, DEFAULT_FUN_RIGID_BODY.angularDamping, 0.02, 0.98),
      gravityScale: clampNum(rr.gravityScale, DEFAULT_FUN_RIGID_BODY.gravityScale, -1.0, 2.0),
      restitution: clampNum(rr.restitution, DEFAULT_FUN_RIGID_BODY.restitution, 0.0, 0.95),
      friction: clampNum(rr.friction, DEFAULT_FUN_RIGID_BODY.friction, 0.0, 1.0),
      floorContactEnabled: clampBool(rr.floorContactEnabled, DEFAULT_FUN_RIGID_BODY.floorContactEnabled),
      floorMargin: clampNum(rr.floorMargin, DEFAULT_FUN_RIGID_BODY.floorMargin, 0.0, 0.25),
      twistConstraint: clampNum(rr.twistConstraint, DEFAULT_FUN_RIGID_BODY.twistConstraint, 0.0, 1.0),
      impulseSensitivity: clampNum(rr.impulseSensitivity, DEFAULT_FUN_RIGID_BODY.impulseSensitivity, 0.0, 2.0),
      inertiaScale: clampNum(rr.inertiaScale, DEFAULT_FUN_RIGID_BODY.inertiaScale, 0.2, 4.0),
      maxLinearVel: clampNum(rr.maxLinearVel, DEFAULT_FUN_RIGID_BODY.maxLinearVel, 0.5, 16.0),
      maxAngularVel: clampNum(rr.maxAngularVel, DEFAULT_FUN_RIGID_BODY.maxAngularVel, 0.5, 16.0),
      solverIterations: Math.round(clampNum(rr.solverIterations, DEFAULT_FUN_RIGID_BODY.solverIterations, 1, 8)),
      targets: sanitizeTargets(rr.targets, DEFAULT_FUN_BONE_TARGETS),
    },
  };
}

export function loadFunTestingConfig(): FunTestingConfig {
  try {
    if (typeof localStorage === 'undefined') return sanitizeFunTestingConfig(DEFAULT_FUN_TESTING_CONFIG);
    const raw = localStorage.getItem(FUN_TESTING_STORAGE_KEY);
    if (!raw) return sanitizeFunTestingConfig(DEFAULT_FUN_TESTING_CONFIG);
    return sanitizeFunTestingConfig(JSON.parse(raw));
  } catch {
    return sanitizeFunTestingConfig(DEFAULT_FUN_TESTING_CONFIG);
  }
}

export function saveFunTestingConfig(cfg: FunTestingConfig): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(FUN_TESTING_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota / private mode failures
  }
}
