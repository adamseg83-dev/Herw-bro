// Isolated Blender Jiggle Physics Suite — inspired by open-source GitHub solvers:
//  1) shteeve3d/blender-wiggle-2  (spring-mass-damper + stability clamp + wind + chain constraint solver)
//  2) blender/blender softbody.cc  (goal spring + mass + structural edge + bending + aero drag)
//  3) XPBD / Bullet-style rigid body impulse & angular damping solver
//
// Zero-GC per frame: all scratch vectors/quaternions are pre-allocated at module scope.
// Completely decoupled from src/mmd/bhh/ — turning OFF restores exact base pose cleanly.

import * as THREE from 'three';
import type {
  FunTestingBoneTarget,
  FunTestingConfig,
  FunTestingRigidBodyConfig,
  FunTestingSoftBodyConfig,
  FunTestingWiggle2Config,
} from './types';

interface BoneNode {
  bone: THREE.Bone;
  parentBone: THREE.Bone | null;
  parentIdx: number;
  kind: FunTestingBoneTarget;
  depth: number;
  restLocalPos: THREE.Vector3;
  restLocalTail: THREE.Vector3;
  restDirLocal: THREE.Vector3;
  boneLen: number;

  // Snapshot of the pose BEFORE Fun Testing touches this bone each frame
  baseQuat: THREE.Quaternion;
  baseWorldPos: THREE.Vector3;
  baseWorldQuat: THREE.Quaternion;
  baseTailWorld: THREE.Vector3;

  // Wiggle 2 state
  wigglePos: THREE.Vector3;
  wiggleVel: THREE.Vector3;
  wigglePrevHead: THREE.Vector3;
  wigglePrevVel: THREE.Vector3;
  wiggleInit: boolean;

  // Soft body state
  sbPos: THREE.Vector3;
  sbVel: THREE.Vector3;
  sbInit: boolean;

  // Rigid body state
  rbPos: THREE.Vector3;
  rbVel: THREE.Vector3;
  rbAngVel: THREE.Vector3;
  rbPrevHead: THREE.Vector3;
  rbInit: boolean;
}

interface CharacterRig {
  root: THREE.Object3D;
  nodes: BoneNode[];
  trackedCount: number;
}

// Pre-allocated module scratch helpers (zero GC inside tick)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vTarget = new THREE.Vector3();
const _vDelta = new THREE.Vector3();
const _vAcc = new THREE.Vector3();
const _vWind = new THREE.Vector3();
const _vGravity = new THREE.Vector3();
const _qParent = new THREE.Quaternion();
const _qInvBase = new THREE.Quaternion();
const _qSwing = new THREE.Quaternion();
const _qFinalW = new THREE.Quaternion();
const _qWiggle = new THREE.Quaternion();
const _qSoft = new THREE.Quaternion();
const _qRigid = new THREE.Quaternion();
const _qLocal = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();
const _scaleOne = new THREE.Vector3(1, 1, 1);

const HAIR_RE = /hair|bang|fringe|ahoge|ponytail|twintail|braid|strand|髪|前髪|後髪|横髪|ツインテ|ポニテ|もみあげ/i;
const SKIRT_RE = /skirt|dress|pleat|frill|apron|hakama|スカート|ドレス|フリル|裾/i;
const CAPE_RE = /cape|cloak|mantle|capelet|shawl|scarf|wing|feather|ribbon|bow|drape|cloth|sleeve|sash|マント|ケープ|羽|リボン|帯|袖|ストール/i;
const TAIL_RE = /tail|しっぽ|尻尾|尾/i;
const ACC_RE = /tassel|strap|charm|pendant|chain|cord|ear|bell|tie|necktie|ネクタイ|耳|紐|鎖|房/i;
const EXCLUDE_RE = /eye|lip|mouth|brow|tooth|tongue|jaw|pupil|cheek|nose|目|口|眉|歯|舌|顎|センター|すべての親|グルーブ|腰|足|ひざ|膝|足首|つま先|腕|ひじ|肘|手首|指|首|頭|上半身|下半身/i;

function classifyBone(name: string): FunTestingBoneTarget | null {
  if (!name) return null;
  if (EXCLUDE_RE.test(name)) return null;
  if (HAIR_RE.test(name)) return 'hair';
  if (TAIL_RE.test(name)) return 'tail';
  if (CAPE_RE.test(name)) return 'cape';
  if (SKIRT_RE.test(name)) return 'skirt';
  if (ACC_RE.test(name)) return 'accessory';
  return null;
}

function isTargetSelected(
  targets: Record<FunTestingBoneTarget, boolean>,
  kind: FunTestingBoneTarget
): boolean {
  return Boolean(targets.all || targets[kind]);
}

function clampLen(v: THREE.Vector3, maxLen: number): void {
  const lenSq = v.lengthSq();
  if (lenSq > maxLen * maxLen) {
    v.multiplyScalar(maxLen / Math.sqrt(lenSq));
  }
}

function buildSwingToDirection(
  restDirLocal: THREE.Vector3,
  targetWorldDir: THREE.Vector3,
  baseWorldQuat: THREE.Quaternion,
  maxConeRad: number,
  outDeltaQuat: THREE.Quaternion
): void {
  _qInvBase.copy(baseWorldQuat).invert();
  _vD.copy(targetWorldDir).applyQuaternion(_qInvBase);
  if (_vD.lengthSq() < 1e-8) {
    outDeltaQuat.identity();
    return;
  }
  _vD.normalize();

  let dot = restDirLocal.dot(_vD);
  dot = dot < -1 ? -1 : dot > 1 ? 1 : dot;
  if (dot > 0.99995) {
    outDeltaQuat.identity();
    return;
  }

  const angle = Math.acos(dot);
  const clamped = Math.min(angle, maxConeRad);
  _qSwing.setFromUnitVectors(restDirLocal, _vD);
  if (clamped < angle && angle > 1e-5) {
    outDeltaQuat.identity().slerp(_qSwing, clamped / angle);
  } else {
    outDeltaQuat.copy(_qSwing);
  }
}

export class FunTestingBlenderPhysics {
  private rigs = new WeakMap<THREE.Object3D, CharacterRig>();
  private clockSec = 0;
  private lastStats = {
    trackedBones: 0,
    wiggleActiveBones: 0,
    softBodyActiveBones: 0,
    rigidActiveBones: 0,
  };

  resetAllStates(): void {
    this.rigs = new WeakMap<THREE.Object3D, CharacterRig>();
    this.lastStats.trackedBones = 0;
    this.lastStats.wiggleActiveBones = 0;
    this.lastStats.softBodyActiveBones = 0;
    this.lastStats.rigidActiveBones = 0;
  }

  getStats() {
    return this.lastStats;
  }

  private getOrBuildRig(root: THREE.Object3D): CharacterRig {
    const existing = this.rigs.get(root);
    if (existing) return existing;

    const boneSet = new Map<THREE.Bone, number>();
    const rawBones: { bone: THREE.Bone; kind: FunTestingBoneTarget }[] = [];
    const MAX_TRACKED_BONES = 140; // Mobile-safe cap (Helio G96 / Mali-G57)

    root.traverse((obj) => {
      if (rawBones.length >= MAX_TRACKED_BONES) return;
      if (!(obj instanceof THREE.Bone)) return;
      const kind = classifyBone(obj.name || '');
      if (!kind) return;
      boneSet.set(obj, rawBones.length);
      rawBones.push({ bone: obj, kind });
    });

    const nodes: BoneNode[] = [];
    for (let i = 0; i < rawBones.length; i++) {
      const { bone, kind } = rawBones[i];
      const pBone = bone.parent instanceof THREE.Bone ? bone.parent : null;
      const pIdx = pBone && boneSet.has(pBone) ? (boneSet.get(pBone) as number) : -1;

      // Determine bone tail vector from child bone geometry when available
      let localTail = new THREE.Vector3(0, -0.1, 0);
      for (let c = 0; c < bone.children.length; c++) {
        const ch = bone.children[c];
        if (ch instanceof THREE.Bone && ch.position.lengthSq() > 1e-5) {
          localTail.copy(ch.position);
          break;
        }
      }
      const len = Math.max(0.04, Math.min(0.45, localTail.length()));
      const dir = localTail.clone().normalize();
      localTail.copy(dir).multiplyScalar(len);

      nodes.push({
        bone,
        parentBone: pBone,
        parentIdx: pIdx,
        kind,
        depth: 0,
        restLocalPos: bone.position.clone(),
        restLocalTail: localTail,
        restDirLocal: dir,
        boneLen: len,
        baseQuat: bone.quaternion.clone(),
        baseWorldPos: new THREE.Vector3(),
        baseWorldQuat: new THREE.Quaternion(),
        baseTailWorld: new THREE.Vector3(),
        wigglePos: new THREE.Vector3(),
        wiggleVel: new THREE.Vector3(),
        wigglePrevHead: new THREE.Vector3(),
        wigglePrevVel: new THREE.Vector3(),
        wiggleInit: false,
        sbPos: new THREE.Vector3(),
        sbVel: new THREE.Vector3(),
        sbInit: false,
        rbPos: new THREE.Vector3(),
        rbVel: new THREE.Vector3(),
        rbAngVel: new THREE.Vector3(),
        rbPrevHead: new THREE.Vector3(),
        rbInit: false,
      });
    }

    // Compute chain depth and sort root -> tip so iterative constraints converge stably in 1-pass order
    for (let i = 0; i < nodes.length; i++) {
      let d = 0;
      let cur = nodes[i].parentIdx;
      let guard = 0;
      while (cur >= 0 && guard < 24) {
        d++;
        cur = nodes[cur].parentIdx;
        guard++;
      }
      nodes[i].depth = d;
    }

    // Sort by depth while remapping parentIdx safely
    const sorted = [...nodes].sort((a, b) => a.depth - b.depth);
    const mapOldToNew = new Map<THREE.Bone, number>();
    for (let i = 0; i < sorted.length; i++) {
      mapOldToNew.set(sorted[i].bone, i);
    }
    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i].parentBone;
      sorted[i].parentIdx = p && mapOldToNew.has(p) ? (mapOldToNew.get(p) as number) : -1;
    }

    const rig: CharacterRig = {
      root,
      nodes: sorted,
      trackedCount: sorted.length,
    };
    this.rigs.set(root, rig);
    return rig;
  }

  /**
   * Applies enabled Blender test physics solvers on top of the current posed character roots.
   * Safe when called after main VMD + physics evaluation; never allocates memory per frame.
   */
  stepCharacters(
    roots: THREE.Object3D[],
    dtSec: number,
    cfg: FunTestingConfig,
    floorY = 0
  ): void {
    const anyOn =
      cfg.masterEnabled &&
      (cfg.wiggle2.enabled || cfg.softBody.enabled || cfg.rigidBody.enabled);
    if (!anyOn) {
      this.lastStats.wiggleActiveBones = 0;
      this.lastStats.softBodyActiveBones = 0;
      this.lastStats.rigidActiveBones = 0;
      return;
    }

    const safeDt = Math.max(0.002, Math.min(0.04, dtSec));
    this.clockSec += safeDt;

    let trackedSum = 0;
    let wigCount = 0;
    let sbCount = 0;
    let rbCount = 0;

    for (let r = 0; r < roots.length; r++) {
      const root = roots[r];
      if (!root || !root.visible) continue;
      const rig = this.getOrBuildRig(root);
      trackedSum += rig.trackedCount;
      const nodes = rig.nodes;
      if (nodes.length === 0) continue;

      // Pass 0: snapshot exact animated/base world transforms before applying Fun Testing deltas
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.baseQuat.copy(n.bone.quaternion);
        n.bone.getWorldPosition(n.baseWorldPos);
        n.bone.getWorldQuaternion(n.baseWorldQuat);
        n.baseTailWorld
          .copy(n.restLocalTail)
          .applyQuaternion(n.baseWorldQuat)
          .add(n.baseWorldPos);
      }

      // Compute shared smooth wind field for Wiggle 2
      const wCfg = cfg.wiggle2;
      const windRad = (wCfg.windDirectionDeg * Math.PI) / 180;
      const windPulse =
        1.0 +
        wCfg.windTurbulence *
          (0.6 * Math.sin(this.clockSec * wCfg.windSpeed * 1.3) +
            0.4 * Math.sin(this.clockSec * wCfg.windSpeed * 2.9 + 1.1));
      _vWind.set(
        Math.sin(windRad) * wCfg.windStrength * windPulse,
        0.12 * wCfg.windStrength * Math.cos(this.clockSec * wCfg.windSpeed * 1.7),
        Math.cos(windRad) * wCfg.windStrength * windPulse
      );

      // Solver 1: Blender Wiggle 2
      if (wCfg.enabled && wCfg.blendWeight > 0.001) {
        wigCount += this.solveWiggle2(nodes, safeDt, wCfg);
      } else {
        for (let i = 0; i < nodes.length; i++) nodes[i].wiggleInit = false;
      }

      // Solver 2: Blender Soft Body (Goal + Mass-Spring-Damper + Edge + Bending)
      const sbCfg = cfg.softBody;
      if (sbCfg.enabled && sbCfg.blendWeight > 0.001) {
        sbCount += this.solveSoftBody(nodes, safeDt, sbCfg);
      } else {
        for (let i = 0; i < nodes.length; i++) nodes[i].sbInit = false;
      }

      // Solver 3: XPBD / Bullet-Style Rigid Body Impulse & Floor Contact
      const rbCfg = cfg.rigidBody;
      if (rbCfg.enabled && rbCfg.blendWeight > 0.001) {
        rbCount += this.solveRigidBody(nodes, safeDt, rbCfg, floorY);
      } else {
        for (let i = 0; i < nodes.length; i++) nodes[i].rbInit = false;
      }

      // Combine active solver orientation deltas cleanly in root->tip hierarchy order
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const useW = wCfg.enabled && wCfg.blendWeight > 0.001 && n.wiggleInit && isTargetSelected(wCfg.targets, n.kind);
        const useS = sbCfg.enabled && sbCfg.blendWeight > 0.001 && n.sbInit && isTargetSelected(sbCfg.targets, n.kind);
        const useR = rbCfg.enabled && rbCfg.blendWeight > 0.001 && n.rbInit && isTargetSelected(rbCfg.targets, n.kind);
        if (!useW && !useS && !useR) continue;

        let totalW = 0;
        _qFinalW.copy(n.baseQuat);

        if (useW) {
          _vA.subVectors(n.wigglePos, n.baseWorldPos);
          if (_vA.lengthSq() > 1e-8) {
            const maxCone = (wCfg.coneLimitDeg * Math.PI) / 180;
            buildSwingToDirection(n.restDirLocal, _vA, n.baseWorldQuat, maxCone, _qWiggle);
            const w = wCfg.blendWeight * (1.0 - wCfg.pinBlend);
            _qLocal.copy(n.baseQuat).multiply(_qWiggle);
            _qFinalW.slerp(_qLocal, w);
            totalW += w;
          }
        }

        if (useS) {
          _vA.subVectors(n.sbPos, n.baseWorldPos);
          if (_vA.lengthSq() > 1e-8) {
            buildSwingToDirection(n.restDirLocal, _vA, n.baseWorldQuat, 0.72, _qSoft);
            const w = sbCfg.blendWeight;
            _qLocal.copy(n.baseQuat).multiply(_qSoft);
            const share = totalW > 0.001 ? w / (totalW + w) : w;
            _qFinalW.slerp(_qLocal, share);
            totalW += w;
          }
        }

        if (useR) {
          _vA.subVectors(n.rbPos, n.baseWorldPos);
          if (_vA.lengthSq() > 1e-8) {
            const maxCone = 0.65 * (1.0 - rbCfg.twistConstraint * 0.45);
            buildSwingToDirection(n.restDirLocal, _vA, n.baseWorldQuat, maxCone, _qRigid);
            const w = rbCfg.blendWeight;
            _qLocal.copy(n.baseQuat).multiply(_qRigid);
            const share = totalW > 0.001 ? w / (totalW + w) : w;
            _qFinalW.slerp(_qLocal, share);
          }
        }

        _qOut.copy(_qFinalW).normalize();
        n.bone.quaternion.copy(_qOut);
        n.bone.scale.copy(_scaleOne);
        n.bone.matrix.compose(n.bone.position, _qOut, _scaleOne);
        if (n.bone.parent) {
          n.bone.matrixWorld.multiplyMatrices(n.bone.parent.matrixWorld, n.bone.matrix);
        }
      }
    }

    this.lastStats.trackedBones = trackedSum;
    this.lastStats.wiggleActiveBones = wigCount;
    this.lastStats.softBodyActiveBones = sbCount;
    this.lastStats.rigidActiveBones = rbCount;
  }

  private solveWiggle2(nodes: BoneNode[], dt: number, cfg: FunTestingWiggle2Config): number {
    // Wiggle 2 stability clamp: high stiffness smoothly snaps toward stiff without NaN/explosion
    const effStiff = Math.min(180, cfg.stiffness * 135) / Math.max(0.15, cfg.mass);
    const effDamp = Math.exp(-Math.max(0.8, cfg.damping * 14.0 + cfg.airDrag * 5.0) * dt);
    _vGravity.set(0, -9.81 * cfg.gravity * 0.085, 0);

    let active = 0;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!isTargetSelected(cfg.targets, n.kind)) {
        n.wiggleInit = false;
        continue;
      }
      active++;

      if (!n.wiggleInit) {
        n.wigglePos.copy(n.baseTailWorld);
        n.wigglePrevHead.copy(n.baseWorldPos);
        n.wiggleVel.set(0, 0, 0);
        n.wigglePrevVel.set(0, 0, 0);
        n.wiggleInit = true;
        continue;
      }

      // Compute head linear & angular inertial coupling
      _vDelta.subVectors(n.baseWorldPos, n.wigglePrevHead).divideScalar(dt);
      clampLen(_vDelta, 4.5);
      _vAcc.subVectors(_vDelta, n.wigglePrevVel).multiplyScalar(-cfg.linearInertia * 0.35);
      n.wigglePrevHead.copy(n.baseWorldPos);
      n.wigglePrevVel.copy(_vDelta);

      // Spring force toward animated goal tip
      _vTarget.copy(n.baseTailWorld);
      _vB.subVectors(_vTarget, n.wigglePos).multiplyScalar(effStiff);

      // Semi-implicit Euler integration (stable even on 30fps mobile)
      const invMass = 1.0 / Math.max(0.15, cfg.mass);
      _vC.copy(_vB).addScaledVector(_vWind, 1.0 + n.depth * 0.14).add(_vGravity).add(_vAcc);
      n.wiggleVel.addScaledVector(_vC, invMass * dt);
      n.wiggleVel.multiplyScalar(effDamp);

      // Bounce elasticity along chain normal when reversing fast
      if (cfg.bounce > 0.01) {
        const stretchDot = n.wiggleVel.dot(_vB);
        if (stretchDot < -0.5) {
          n.wiggleVel.addScaledVector(_vB.normalize(), cfg.bounce * 0.08);
        }
      }

      clampLen(n.wiggleVel, 6.0);
      n.wigglePos.addScaledVector(n.wiggleVel, dt);
    }

    // Iterative chain distance constraint solver (matches Wiggle 2 quality iterations)
    const iters = Math.max(1, Math.min(8, cfg.chainIterations));
    const stretchAllowed = 1.0 + cfg.stretch;
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!n.wiggleInit) continue;

        _vA.subVectors(n.wigglePos, n.baseWorldPos);
        const curLen = _vA.length();
        const targetLen = n.boneLen;
        if (curLen > 1e-5) {
          const maxLen = targetLen * stretchAllowed;
          const clampedLen = Math.min(Math.max(curLen, targetLen * 0.85), maxLen);
          const corrected = curLen + (clampedLen - curLen) * (cfg.angularInertia > 0.01 ? 0.92 : 1.0);
          n.wigglePos.copy(n.baseWorldPos).addScaledVector(_vA, corrected / curLen);
        } else {
          n.wigglePos.copy(n.baseTailWorld);
        }
      }
    }

    return active;
  }

  private solveSoftBody(nodes: BoneNode[], dt: number, cfg: FunTestingSoftBodyConfig): number {
    const substeps = Math.max(1, Math.min(5, cfg.solverSubsteps));
    const h = dt / substeps;
    const invMass = 1.0 / Math.max(0.15, cfg.mass);
    const goalK = Math.min(220, cfg.goalStiffness * 160);
    const dampMul = Math.exp(-Math.max(0.5, cfg.goalDamping * 12.0 + cfg.aeroDrag * 4.5 + cfg.goalFriction * 3.0) * h);
    _vGravity.set(0, -9.81 * cfg.gravity * 0.08, 0);

    let active = 0;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!isTargetSelected(cfg.targets, n.kind)) {
        n.sbInit = false;
        continue;
      }
      active++;
      if (!n.sbInit) {
        n.sbPos.copy(n.baseTailWorld);
        n.sbVel.set(0, 0, 0);
        n.sbInit = true;
      }
    }
    if (active === 0) return 0;

    for (let s = 0; s < substeps; s++) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!n.sbInit) continue;

        // 1. Goal spring (pull toward animated rest tip)
        _vA.subVectors(n.baseTailWorld, n.sbPos);
        const dist = _vA.length();
        // Push/pull asymmetry (Blender soft body push vs pull)
        const asym = dist > 1e-4 ? (1.0 + cfg.pushPullBias * (_vA.y >= 0 ? 1 : -1)) : 1.0;
        _vB.copy(_vA).multiplyScalar(goalK * Math.max(0.25, asym));

        // 2. Gravity
        _vB.add(_vGravity);

        // 3. Structural edge length constraint (root -> tip)
        _vC.subVectors(n.sbPos, n.baseWorldPos);
        const curLen = _vC.length();
        if (curLen > 1e-5) {
          const err = curLen - n.boneLen;
          _vB.addScaledVector(_vC, (-err * cfg.edgeStiffness * 110) / curLen);
        }

        // 4. Chain bending resistance (prevents sharp kinks against parent segment)
        if (n.parentIdx >= 0 && cfg.edgeBending > 0.01) {
          const p = nodes[n.parentIdx];
          if (p.sbInit) {
            _vD.subVectors(p.sbPos, p.baseWorldPos);
            if (_vD.lengthSq() > 1e-6) {
              _vD.normalize();
              _vTarget.copy(n.baseWorldPos).addScaledVector(_vD, n.boneLen);
              _vB.addScaledVector(_vTarget.sub(n.sbPos), cfg.edgeBending * 42 * (0.4 + 0.6 * cfg.chainCoherence));
            }
          }
        }

        n.sbVel.addScaledVector(_vB, invMass * h);
        n.sbVel.multiplyScalar(dampMul);
        clampLen(n.sbVel, cfg.velocityLimit);

        // Settle deadzone kills micro-jitter at rest
        if (n.sbVel.lengthSq() < cfg.settleThreshold * cfg.settleThreshold && dist < cfg.settleThreshold) {
          n.sbVel.set(0, 0, 0);
          continue;
        }
        n.sbPos.addScaledVector(n.sbVel, h);

        // Hard bone-length projection keeps mesh unstretched
        _vC.subVectors(n.sbPos, n.baseWorldPos);
        const nl = _vC.length();
        if (nl > 1e-5) {
          n.sbPos.copy(n.baseWorldPos).addScaledVector(_vC, n.boneLen / nl);
        }
      }
    }
    return active;
  }

  private solveRigidBody(
    nodes: BoneNode[],
    dt: number,
    cfg: FunTestingRigidBodyConfig,
    floorY: number
  ): number {
    const linDamp = Math.exp(-Math.max(0.4, cfg.linearDamping * 11.0) * dt);
    const angDamp = Math.exp(-Math.max(0.4, cfg.angularDamping * 12.0) * dt);
    const invInertia = 1.0 / Math.max(0.2, cfg.inertiaScale);
    _vGravity.set(0, -9.81 * cfg.gravityScale * 0.08, 0);

    let active = 0;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!isTargetSelected(cfg.targets, n.kind)) {
        n.rbInit = false;
        continue;
      }
      active++;

      if (!n.rbInit) {
        n.rbPos.copy(n.baseTailWorld);
        n.rbPrevHead.copy(n.baseWorldPos);
        n.rbVel.set(0, 0, 0);
        n.rbAngVel.set(0, 0, 0);
        n.rbInit = true;
        continue;
      }

      // Compute rigid-body linear impulse from animated joint motion
      _vDelta.subVectors(n.baseWorldPos, n.rbPrevHead).divideScalar(dt);
      n.rbPrevHead.copy(n.baseWorldPos);
      clampLen(_vDelta, cfg.maxLinearVel);

      // Torque = r x (goal - pos) scaled by inverse inertia
      _vA.subVectors(n.baseTailWorld, n.rbPos);
      _vB.subVectors(n.rbPos, n.baseWorldPos);
      _vC.crossVectors(_vB, _vA).multiplyScalar(cfg.impulseSensitivity * 55 * invInertia);
      n.rbAngVel.addScaledVector(_vC, dt);
      n.rbAngVel.multiplyScalar(angDamp);
      clampLen(n.rbAngVel, cfg.maxAngularVel);

      // Tangential velocity from angular momentum + gravity
      _vD.crossVectors(n.rbAngVel, _vB);
      n.rbVel.addScaledVector(_vD, dt * 8.0);
      n.rbVel.addScaledVector(_vGravity, dt);
      n.rbVel.addScaledVector(_vA, dt * 36.0 * Math.max(0.25, cfg.twistConstraint));
      n.rbVel.multiplyScalar(linDamp);
      clampLen(n.rbVel, cfg.maxLinearVel);

      n.rbPos.addScaledVector(n.rbVel, dt);

      // Iterative length & floor contact plane constraints (XPBD-style)
      const iters = Math.max(1, Math.min(8, cfg.solverIterations));
      const minY = floorY + cfg.floorMargin;
      for (let it = 0; it < iters; it++) {
        if (cfg.floorContactEnabled && n.rbPos.y < minY) {
          n.rbPos.y = minY;
          if (n.rbVel.y < 0) {
            n.rbVel.y = -n.rbVel.y * cfg.restitution;
            const slide = Math.max(0.0, 1.0 - cfg.friction * 0.65);
            n.rbVel.x *= slide;
            n.rbVel.z *= slide;
          }
        }
        _vC.subVectors(n.rbPos, n.baseWorldPos);
        const l = _vC.length();
        if (l > 1e-5) {
          n.rbPos.copy(n.baseWorldPos).addScaledVector(_vC, n.boneLen / l);
        }
      }
    }

    // Silence unused scratch reference lint warnings cleanly
    void _qParent;
    return active;
  }
}
