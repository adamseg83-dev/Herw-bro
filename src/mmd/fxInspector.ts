import type { Converted, EffectInfo } from './fx';

export type FxTargetScope = 'auto' | 'floor' | 'stage' | 'model' | 'both';
export type ActiveFxSlotKey = Exclude<FxTargetScope, 'auto'>;

export type FxDetectedKind =
  | 'floor_reflection'
  | 'model_shader'
  | 'stage_shader'
  | 'object_shader';

export interface FxEffectAnalysis {
  file: string;
  detectedKind: FxDetectedKind;
  recommendedTarget: ActiveFxSlotKey;
  label: string;
  reason: string;
  hasOffscreen: boolean;
  hasFloorReflection: boolean;
  offscreenTargets: string[];
  renderOffscreenTargets: string[];
  hasEdgePass: boolean;
  hasShadowPass: boolean;
  usesToon: boolean;
  usesSphere: boolean;
  usesBones: boolean;
  drawPassCount: number;
  emptyPassCount: number;
  controlNames: string[];
  isSubShader: boolean;
}

const REFLECTION_HINT_RE = /(?:working[_ -]?floor|mirror|reflect|water|floor|wf_|床|鏡|反射|水面)/i;
const EMITTER_TARGET_RE = /(?:emitter|autoluminous|_al\b|glow|bloom)/i;
const MODEL_HINT_RE =
  /(?:skin|hair|face|eye|body|chara|character|model|cloth|toon|anime|pmx|pmd|avatar|肌|髪|顔|目|服|キャラ|人物|モデル)/i;
const STAGE_HINT_RE =
  /(?:stage|room|wall|ceiling|sky|dome|bg|background|env|prop|ground|floor|tile|hall|arena|ステージ|部屋|背景|床|壁|天井)/i;

function normalizePathKey(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
}

function getFileBase(p: string): string {
  const norm = normalizePathKey(p);
  const idx = norm.lastIndexOf('/');
  return idx >= 0 ? norm.slice(idx + 1) : norm;
}

function collectReferencedSubShaders(manifest: Converted): Set<string> {
  const refs = new Set<string>();
  for (const eff of Object.values(manifest.effects)) {
    for (const off of eff.offscreen) {
      for (const [, target] of off.defaultEffect) {
        if (!target || /^(hide|none)$/i.test(target.trim())) continue;
        const base = getFileBase(target.trim());
        if (base) refs.add(base);
      }
    }
  }
  return refs;
}

export function analyzeFxEffect(
  manifest: Converted,
  file: string,
  subShaderRefs?: Set<string>
): FxEffectAnalysis {
  const eff: EffectInfo | undefined = manifest.effects[file];
  if (!eff) {
    return {
      file,
      detectedKind: 'object_shader',
      recommendedTarget: 'stage',
      label: 'Object Shader',
      reason: 'Maklumat effect tidak ditemui dalam manifest.',
      hasOffscreen: false,
      hasFloorReflection: false,
      offscreenTargets: [],
      renderOffscreenTargets: [],
      hasEdgePass: false,
      hasShadowPass: false,
      usesToon: false,
      usesSphere: false,
      usesBones: false,
      drawPassCount: 0,
      emptyPassCount: 0,
      controlNames: [],
      isSubShader: /\.fxsub$/i.test(file),
    };
  }

  const refs = subShaderRefs ?? collectReferencedSubShaders(manifest);
  const isSubShader = /\.fxsub$/i.test(file) || refs.has(getFileBase(file));

  const offscreenTargets = eff.offscreen.map((o) => o.name);
  const hasOffscreen = eff.offscreen.length > 0;
  const hasSelfHideOffscreen = eff.offscreen.some((o) =>
    o.defaultEffect.some(([pat, act]) => pat === 'self' && /^hide$/i.test(act.trim()))
  );
  const hasReflectionNameHint =
    REFLECTION_HINT_RE.test(file) ||
    eff.offscreen.some((o) => REFLECTION_HINT_RE.test(o.name));
  const hasFloorReflection = hasOffscreen && (hasSelfHideOffscreen || hasReflectionNameHint);

  const filteredTargets = offscreenTargets.filter((name) => !EMITTER_TARGET_RE.test(name));
  const renderOffscreenTargets = hasOffscreen
    ? filteredTargets.length > 0
      ? filteredTargets
      : offscreenTargets
    : [];

  let hasEdgePass = false;
  let hasShadowPass = false;
  let usesToon = false;
  let usesSphere = false;
  let usesBones = false;
  let drawPassCount = 0;
  let emptyPassCount = 0;
  const controlSet = new Set<string>();

  for (const tech of eff.techniques) {
    if (tech.useToon) usesToon = true;
    if (tech.useSphereMap) usesSphere = true;
    if (tech.passes.length === 0) {
      emptyPassCount += 1;
      continue;
    }
    drawPassCount += tech.passes.length;
    if (tech.mmdPass === 'edge') hasEdgePass = true;
    if (tech.mmdPass === 'shadow' || tech.mmdPass === 'zplot') hasShadowPass = true;
    for (const pass of tech.passes) {
      for (const u of pass.uniforms) {
        if (u.kind === 'builtin') {
          if (u.semantic === 'TOONCOLOR' || u.semantic === 'USE_TOON') usesToon = true;
          if (u.semantic === 'USE_SPHEREMAP') usesSphere = true;
        } else if (u.kind === 'texture') {
          if (u.texture?.semantic === 'MATERIALTOONTEXTURE') usesToon = true;
          if (u.texture?.semantic === 'MATERIALSPHEREMAP') usesSphere = true;
        } else if (u.kind === 'control' && u.control) {
          controlSet.add(u.control.name);
          if (
            u.control.item &&
            !/^(Tr|Si|Rx|Ry|Rz|X|Y|Z)$/i.test(u.control.item)
          ) {
            usesBones = true;
          }
        }
      }
    }
  }

  const controlNames = Array.from(controlSet);
  const modelNameHint = MODEL_HINT_RE.test(file);
  const stageNameHint = STAGE_HINT_RE.test(file);

  let modelScore = 0;
  let stageScore = 0;
  if (usesToon) modelScore += 2;
  if (hasEdgePass) modelScore += 2;
  if (usesBones) modelScore += 2;
  if (modelNameHint) modelScore += 2;
  if (usesSphere && !stageNameHint) modelScore += 1;
  if (stageNameHint) stageScore += 3;

  let detectedKind: FxDetectedKind;
  let recommendedTarget: ActiveFxSlotKey;
  let label: string;
  let reason: string;

  if (hasFloorReflection) {
    detectedKind = 'floor_reflection';
    recommendedTarget = 'floor';
    label = 'Floor Reflection';
    const skipped = offscreenTargets.filter((t) => !renderOffscreenTargets.includes(t));
    reason = `OFFSCREENRENDERTARGET: ${renderOffscreenTargets.join(', ')}${
      skipped.length ? ` (skip ${skipped.join(', ')})` : ''
    }${hasSelfHideOffscreen ? ' · self=hide' : ''}`;
  } else if (modelScore >= 2 && modelScore > stageScore) {
    detectedKind = 'model_shader';
    recommendedTarget = 'model';
    label = 'Model Shader';
    const cues: string[] = [];
    if (usesToon) cues.push('UseToon');
    if (hasEdgePass) cues.push('Edge pass');
    if (usesBones) cues.push('Bone control');
    if (modelNameHint && cues.length === 0) cues.push('nama fail model');
    reason = cues.join(' + ') || 'Sesuai untuk mesh model/character.';
  } else if (stageScore > modelScore) {
    detectedKind = 'stage_shader';
    recommendedTarget = 'stage';
    label = 'Stage Shader';
    reason = hasOffscreen
      ? `Offscreen (${renderOffscreenTargets.join(', ')}) + nama fail stage`
      : 'Nama fail menunjukkan shader stage / persekitaran.';
  } else {
    detectedKind = 'object_shader';
    recommendedTarget = 'both';
    label = 'Object Shader (Stage / Model)';
    const cues: string[] = [];
    if (usesToon) cues.push('Toon');
    if (usesSphere) cues.push('SphereMap');
    if (hasOffscreen) cues.push(`Offscreen: ${renderOffscreenTargets.join(', ')}`);
    reason = cues.length
      ? `${cues.join(' · ')} — boleh guna pada stage & model.`
      : 'Shader objek umum — boleh guna pada stage built-in, custom stage, atau model.';
  }

  return {
    file,
    detectedKind,
    recommendedTarget,
    label,
    reason,
    hasOffscreen,
    hasFloorReflection,
    offscreenTargets,
    renderOffscreenTargets,
    hasEdgePass,
    hasShadowPass,
    usesToon,
    usesSphere,
    usesBones,
    drawPassCount,
    emptyPassCount,
    controlNames,
    isSubShader,
  };
}

export function analyzeAllFxEffects(manifest: Converted): Record<string, FxEffectAnalysis> {
  const refs = collectReferencedSubShaders(manifest);
  const out: Record<string, FxEffectAnalysis> = {};
  for (const file of Object.keys(manifest.effects)) {
    out[file] = analyzeFxEffect(manifest, file, refs);
  }
  return out;
}

export function pickDefaultMainEffect(manifest: Converted): string | undefined {
  const analyses = analyzeAllFxEffects(manifest);
  const mainList = manifest.main.length ? manifest.main : Object.keys(manifest.effects);
  const nonSub = mainList.filter((f) => !analyses[f]?.isSubShader);
  return nonSub[0] ?? mainList[0];
}
