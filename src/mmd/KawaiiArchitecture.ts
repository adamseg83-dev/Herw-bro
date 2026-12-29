import * as THREE from 'three';
import { getStageHDTextureSet } from './StageHDTextures';

export type KawaiiArchStyleId =
  | 'sakura_pavilion'
  | 'porcelain_rotunda'
  | 'cloud_garden'
  | 'shinkai_terrace'
  | 'none';

export interface KawaiiArchitectureOptions {
  style: KawaiiArchStyleId;
  envMap: THREE.Texture | null;
  maxAniso: number;
  balustradeVisible: boolean;
  sakuraTreesVisible: boolean;
  lanternWarmth: number;
  archScale: number;
  hdTextureRelief: number;
  primaryColor: string;
  secondaryColor: string;
  isMobile: boolean;
}

/**
 * High-craft Kawaii architecture builder using InstancedMesh for low draw calls
 * on both desktop and mobile GPUs. Uses HD fluted porcelain ceramic textures +
 * derived Sobel normal/roughness maps and rose-gold/champagne metallic trims.
 */
export class KawaiiArchitecture {
  readonly group = new THREE.Group();
  private currentStyle: KawaiiArchStyleId | null = null;
  private porcelainMats: THREE.MeshStandardMaterial[] = [];
  private trimMetalMats: THREE.MeshStandardMaterial[] = [];
  private lanternGlowMats: THREE.MeshStandardMaterial[] = [];
  private blossomInst: THREE.InstancedMesh | null = null;
  private balustradeGroup = new THREE.Group();
  private treesGroup = new THREE.Group();
  private pavilionGroup = new THREE.Group();
  private lanternGroup = new THREE.Group();
  private envMap: THREE.Texture | null = null;
  private maxAniso = 2;
  private isMobile = false;
  private hdReadyBound = false;

  constructor(envMap: THREE.Texture | null, maxAniso: number, isMobile: boolean) {
    this.envMap = envMap;
    this.maxAniso = maxAniso;
    this.isMobile = isMobile;
    this.group.add(this.pavilionGroup);
    this.group.add(this.balustradeGroup);
    this.group.add(this.treesGroup);
    this.group.add(this.lanternGroup);
  }

  private clearGroup(grp: THREE.Group) {
    while (grp.children.length > 0) {
      const ch = grp.children[0];
      grp.remove(ch);
      ch.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
    }
  }

  private disposeAll() {
    this.clearGroup(this.pavilionGroup);
    this.clearGroup(this.balustradeGroup);
    this.clearGroup(this.treesGroup);
    this.clearGroup(this.lanternGroup);
    this.porcelainMats = [];
    this.trimMetalMats = [];
    this.lanternGlowMats = [];
    this.blossomInst = null;
  }

  private createPorcelainMaterial(repeatX: number, repeatY: number, relief = 1.0): THREE.MeshStandardMaterial {
    const texSet = getStageHDTextureSet('kawaii_fluted_porcelain', repeatX, repeatY, this.maxAniso, () => {
      if (!this.hdReadyBound) return;
      this.refreshHDTextures();
    });
    this.hdReadyBound = true;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texSet.map,
      normalMap: texSet.normalMap,
      roughnessMap: texSet.roughnessMap,
      normalScale: new THREE.Vector2(0.85 * relief, 0.85 * relief),
      roughness: 0.34,
      metalness: 0.06,
      envMap: this.envMap,
      envMapIntensity: 0.85,
      side: THREE.DoubleSide,
    });
    this.porcelainMats.push(mat);
    return mat;
  }

  private refreshHDTextures() {
    for (const mat of this.porcelainMats) {
      const rx = mat.map?.repeat.x ?? 4;
      const ry = mat.map?.repeat.y ?? 1;
      const texSet = getStageHDTextureSet('kawaii_fluted_porcelain', rx, ry, this.maxAniso);
      mat.map = texSet.map;
      mat.normalMap = texSet.normalMap;
      mat.roughnessMap = texSet.roughnessMap;
      mat.needsUpdate = true;
    }
  }

  private createRoseGoldMaterial(): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xe6c1a8,
      metalness: 0.86,
      roughness: 0.24,
      envMap: this.envMap,
      envMapIntensity: 1.15,
    });
    this.trimMetalMats.push(mat);
    return mat;
  }

  private createLanternGlowMaterial(): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfff7f2,
      emissive: 0xffd2b8,
      emissiveIntensity: 1.25,
      roughness: 0.22,
      metalness: 0.02,
      envMap: this.envMap,
      envMapIntensity: 0.65,
    });
    this.lanternGlowMats.push(mat);
    return mat;
  }

  private makeTurnedColumnGeo(height: number, baseR: number, segs = 20): THREE.LatheGeometry {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(baseR * 1.9, 0),
      new THREE.Vector2(baseR * 1.85, 0.08),
      new THREE.Vector2(baseR * 1.48, 0.14),
      new THREE.Vector2(baseR * 1.18, 0.22),
      new THREE.Vector2(baseR * 1.04, 0.30),
      new THREE.Vector2(baseR * 0.92, height - 0.34),
      new THREE.Vector2(baseR * 1.15, height - 0.24),
      new THREE.Vector2(baseR * 1.52, height - 0.14),
      new THREE.Vector2(baseR * 1.88, height - 0.06),
      new THREE.Vector2(baseR * 1.92, height),
      new THREE.Vector2(0, height),
    ];
    return new THREE.LatheGeometry(pts, segs);
  }

  private makeBalusterGeo(height = 0.78): THREE.LatheGeometry {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.052, 0),
      new THREE.Vector2(0.048, 0.08),
      new THREE.Vector2(0.032, 0.14),
      new THREE.Vector2(0.054, 0.30),
      new THREE.Vector2(0.042, 0.44),
      new THREE.Vector2(0.026, 0.58),
      new THREE.Vector2(0.044, 0.68),
      new THREE.Vector2(0.050, height),
      new THREE.Vector2(0, height),
    ];
    return new THREE.LatheGeometry(pts, 12);
  }

  private buildBalustrade(radius: number, openGapArc: number, porcelainMat: THREE.MeshStandardMaterial, goldMat: THREE.MeshStandardMaterial) {
    // Low curved marble curb + smooth handrail + turned porcelain spindles via InstancedMesh
    const startAng = openGapArc * 0.5;
    const sweep = Math.PI * 2 - openGapArc;

    // Two-arc symmetry leaving an inviting front entrance toward +Z camera
    const curbGeo = new THREE.TorusGeometry(radius, 0.075, 10, 64, sweep);
    const curb = new THREE.Mesh(curbGeo, porcelainMat);
    curb.rotation.x = Math.PI / 2;
    curb.rotation.z = Math.PI * 0.5 + startAng;
    curb.position.y = 0.095;
    this.balustradeGroup.add(curb);

    const railGeo = new THREE.TorusGeometry(radius, 0.055, 12, 64, sweep);
    const rail = new THREE.Mesh(railGeo, porcelainMat);
    rail.rotation.x = Math.PI / 2;
    rail.rotation.z = Math.PI * 0.5 + startAng;
    rail.position.y = 0.90;
    this.balustradeGroup.add(rail);

    const railTrimGeo = new THREE.TorusGeometry(radius, 0.016, 8, 64, sweep);
    const railTrim = new THREE.Mesh(railTrimGeo, goldMat);
    railTrim.rotation.x = Math.PI / 2;
    railTrim.rotation.z = Math.PI * 0.5 + startAng;
    railTrim.position.y = 0.955;
    this.balustradeGroup.add(railTrim);

    // Turned balusters (single InstancedMesh draw call!)
    const balusterCount = this.isMobile ? 28 : 42;
    const balGeo = this.makeBalusterGeo(0.78);
    const balInst = new THREE.InstancedMesh(balGeo, porcelainMat, balusterCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < balusterCount; i++) {
      const t = i / Math.max(1, balusterCount - 1);
      const ang = startAng + t * sweep;
      const x = Math.sin(ang) * radius;
      const z = -Math.cos(ang) * radius;
      dummy.position.set(x, 0.12, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      balInst.setMatrixAt(i, dummy.matrix);
    }
    balInst.instanceMatrix.needsUpdate = true;
    balInst.computeBoundingSphere();
    this.balustradeGroup.add(balInst);

    // Gate pier finials flanking front opening
    const pierGeo = this.makeTurnedColumnGeo(1.08, 0.095, 16);
    const finialGeo = new THREE.SphereGeometry(0.11, 16, 12);
    for (const side of [-1, 1]) {
      const ang = side * openGapArc * 0.5;
      const px = Math.sin(ang) * radius;
      const pz = Math.cos(ang) * radius;
      const pier = new THREE.Mesh(pierGeo, porcelainMat);
      pier.position.set(px, 0.04, pz);
      this.balustradeGroup.add(pier);
      const orb = new THREE.Mesh(finialGeo, goldMat);
      orb.position.set(px, 1.18, pz);
      this.balustradeGroup.add(orb);
    }
  }

  private buildSakuraTrees(positions: { x: number; z: number; scale: number; rotY: number }[], goldMat: THREE.MeshStandardMaterial) {
    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x5c4347,
      roughness: 0.86,
      metalness: 0.02,
      envMap: this.envMap,
      envMapIntensity: 0.25,
    });

    // Collect blossom cluster transforms across all trees into ONE InstancedMesh draw call!
    const clustersPerTree = this.isMobile ? 22 : 34;
    const totalClusters = positions.length * clustersPerTree;
    const puffGeo = new THREE.IcosahedronGeometry(0.36, 2);
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.02,
      emissive: 0xffb8d2,
      emissiveIntensity: 0.16,
      envMap: this.envMap,
      envMapIntensity: 0.35,
    });
    const blossomInst = new THREE.InstancedMesh(puffGeo, puffMat, totalClusters);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = [0xfff0f6, 0xffd1e3, 0xffb3d1, 0xfccce2, 0xffe4ec];

    let cIdx = 0;
    positions.forEach((tp, tIndex) => {
      const treeGrp = new THREE.Group();
      treeGrp.position.set(tp.x, 0.04, tp.z);
      treeGrp.rotation.y = tp.rotY;
      treeGrp.scale.setScalar(tp.scale);

      // Stone planter ring
      const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 0.26, 20), goldMat);
      planter.position.y = 0.13;
      treeGrp.add(planter);

      // Graceful curved trunk via CatmullRomCurve3
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.15, 0),
        new THREE.Vector3(0.08, 1.15, -0.04),
        new THREE.Vector3(-0.18, 2.25, 0.12),
        new THREE.Vector3(0.14, 3.15, 0.04),
      ]);
      const trunkGeo = new THREE.TubeGeometry(trunkCurve, 14, 0.13, 8, false);
      treeGrp.add(new THREE.Mesh(trunkGeo, barkMat));

      // Three sweeping boughs
      const boughTips: THREE.Vector3[] = [new THREE.Vector3(0.14, 3.22, 0.04)];
      const branchDefs = [
        [new THREE.Vector3(-0.08, 2.05, 0.06), new THREE.Vector3(-0.85, 2.80, 0.42), new THREE.Vector3(-1.45, 3.15, 0.72)],
        [new THREE.Vector3(0.02, 2.40, 0.04), new THREE.Vector3(0.88, 3.00, -0.35), new THREE.Vector3(1.48, 3.28, -0.58)],
        [new THREE.Vector3(0.06, 2.65, 0.08), new THREE.Vector3(-0.22, 3.35, -0.78), new THREE.Vector3(-0.48, 3.68, -1.28)],
      ];
      for (const pts of branchDefs) {
        const bc = new THREE.CatmullRomCurve3(pts);
        const bg = new THREE.TubeGeometry(bc, 10, 0.055, 7, false);
        treeGrp.add(new THREE.Mesh(bg, barkMat));
        boughTips.push(pts[pts.length - 1]);
      }

      this.treesGroup.add(treeGrp);
      treeGrp.updateMatrix();

      // Distribute lush cloud-like blossom clusters around bough tips
      for (let k = 0; k < clustersPerTree; k++) {
        const seed = (tIndex + 1) * 73.13 + k * 19.37;
        const r1 = (Math.sin(seed * 12.9898) * 43758.5453) % 1;
        const r2 = (Math.sin(seed * 78.233) * 43758.5453) % 1;
        const r3 = (Math.sin(seed * 37.719) * 43758.5453) % 1;
        const u1 = r1 < 0 ? r1 + 1 : r1;
        const u2 = r2 < 0 ? r2 + 1 : r2;
        const u3 = r3 < 0 ? r3 + 1 : r3;

        const tip = boughTips[k % boughTips.length];
        const ang = u1 * Math.PI * 2;
        const rad = 0.20 + u2 * 0.88;
        const localPos = new THREE.Vector3(
          tip.x + Math.cos(ang) * rad,
          tip.y + (u3 - 0.35) * 0.65,
          tip.z + Math.sin(ang) * rad
        );
        localPos.applyMatrix4(treeGrp.matrix);

        dummy.position.copy(localPos);
        dummy.rotation.set(u1 * Math.PI, u2 * Math.PI, u3 * Math.PI);
        const sx = (0.72 + u2 * 0.88) * tp.scale;
        const sy = (0.48 + u3 * 0.42) * tp.scale;
        dummy.scale.set(sx, sy, sx * (0.85 + u1 * 0.35));
        dummy.updateMatrix();
        blossomInst.setMatrixAt(cIdx, dummy.matrix);

        color.setHex(palette[Math.floor(u1 * palette.length) % palette.length]);
        blossomInst.setColorAt(cIdx, color);
        cIdx++;
      }
    });

    blossomInst.instanceMatrix.needsUpdate = true;
    if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
    blossomInst.computeBoundingSphere();
    this.blossomInst = blossomInst;
    this.treesGroup.add(blossomInst);
  }

  private buildLanternSconces(radius: number, count: number, goldMat: THREE.MeshStandardMaterial, glowMat: THREE.MeshStandardMaterial) {
    const postGeo = this.makeTurnedColumnGeo(1.75, 0.055, 14);
    const collarGeo = new THREE.TorusGeometry(0.11, 0.016, 10, 20);
    const globeGeo = new THREE.SphereGeometry(0.18, 20, 16);
    const capGeo = new THREE.ConeGeometry(0.15, 0.14, 16);

    const postInst = new THREE.InstancedMesh(postGeo, goldMat, count);
    const collarInst = new THREE.InstancedMesh(collarGeo, goldMat, count);
    const globeInst = new THREE.InstancedMesh(globeGeo, glowMat, count);
    const capInst = new THREE.InstancedMesh(capGeo, goldMat, count);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      // Spread in a graceful horseshoe behind/around dancer, keeping front camera clear
      const t = count === 1 ? 0.5 : i / (count - 1);
      const ang = -2.25 + t * 4.50;
      const lx = Math.sin(ang) * radius;
      const lz = -Math.cos(ang) * radius;

      dummy.position.set(lx, 0.04, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lx, 1.80, lz);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      collarInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lx, 1.98, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      globeInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lx, 2.20, lz);
      dummy.updateMatrix();
      capInst.setMatrixAt(i, dummy.matrix);
    }

    postInst.instanceMatrix.needsUpdate = true;
    collarInst.instanceMatrix.needsUpdate = true;
    globeInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    this.lanternGroup.add(postInst, collarInst, globeInst, capInst);
  }

  private buildPavilion(
    style: KawaiiArchStyleId,
    porcelainMat: THREE.MeshStandardMaterial,
    goldMat: THREE.MeshStandardMaterial,
    glowMat: THREE.MeshStandardMaterial
  ) {
    if (style === 'none') return;

    if (style === 'sakura_pavilion') {
      // Sweeping rear fluted porcelain colonnade wall + scalloped arched portals
      const arcSweep = Math.PI * 0.92;
      const R = 5.95;
      const wallH = 3.85;
      const wallGeo = new THREE.CylinderGeometry(R, R, wallH, 40, 1, true, Math.PI - arcSweep * 0.5, arcSweep);
      const wall = new THREE.Mesh(wallGeo, porcelainMat);
      wall.position.y = wallH * 0.5 + 0.04;
      this.pavilionGroup.add(wall);

      // Crown entablature arch cornice & baseboard
      const corniceGeo = new THREE.TorusGeometry(R, 0.14, 14, 48, arcSweep);
      const cornice = new THREE.Mesh(corniceGeo, goldMat);
      cornice.rotation.x = Math.PI / 2;
      cornice.rotation.z = Math.PI * 0.5 - arcSweep * 0.5;
      cornice.position.y = wallH + 0.04;
      this.pavilionGroup.add(cornice);

      const baseGeo = new THREE.TorusGeometry(R, 0.12, 12, 48, arcSweep);
      const base = new THREE.Mesh(baseGeo, goldMat);
      base.rotation.x = Math.PI / 2;
      base.rotation.z = Math.PI * 0.5 - arcSweep * 0.5;
      base.position.y = 0.14;
      this.pavilionGroup.add(base);

      // 7 turned fluted porcelain columns along the arc (InstancedMesh)
      const colCount = 7;
      const colGeo = this.makeTurnedColumnGeo(wallH, 0.145, 20);
      const colInst = new THREE.InstancedMesh(colGeo, porcelainMat, colCount);
      const capGeo = new THREE.TorusGeometry(0.19, 0.025, 10, 20);
      const capInst = new THREE.InstancedMesh(capGeo, goldMat, colCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < colCount; i++) {
        const ang = Math.PI - arcSweep * 0.5 + (i / (colCount - 1)) * arcSweep;
        const cx = Math.sin(ang) * (R - 0.12);
        const cz = Math.cos(ang) * (R - 0.12);
        dummy.position.set(cx, 0.04, cz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        colInst.setMatrixAt(i, dummy.matrix);
        dummy.position.set(cx, wallH - 0.12, cz);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        capInst.setMatrixAt(i, dummy.matrix);
      }
      colInst.instanceMatrix.needsUpdate = true;
      capInst.instanceMatrix.needsUpdate = true;
      this.pavilionGroup.add(colInst, capInst);

      // Graceful twin framing rose-gold archways near the back-center focal point
      const archR = 2.65;
      const archLegH = 1.65;
      const archMesh = new THREE.Mesh(new THREE.TorusGeometry(archR, 0.095, 16, 48, Math.PI), goldMat);
      archMesh.position.set(0, archLegH, -5.25);
      this.pavilionGroup.add(archMesh);

      const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(archR - 0.11, 0.020, 10, 48, Math.PI), glowMat);
      innerGlow.position.set(0, archLegH, -5.20);
      this.pavilionGroup.add(innerGlow);

      const archColGeo = this.makeTurnedColumnGeo(archLegH + 0.05, 0.105, 18);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(archColGeo, porcelainMat);
        post.position.set(side * archR, 0.04, -5.25);
        this.pavilionGroup.add(post);
      }

      // Soft overhanging canopy pergola ribs radiating softly at crown
      const ribGeo = new THREE.BoxGeometry(0.10, 0.08, 1.55);
      const ribInst = new THREE.InstancedMesh(ribGeo, goldMat, 9);
      for (let i = 0; i < 9; i++) {
        const ang = Math.PI - arcSweep * 0.44 + (i / 8) * arcSweep * 0.88;
        dummy.position.set(Math.sin(ang) * (R - 0.55), wallH + 0.10, Math.cos(ang) * (R - 0.55));
        dummy.rotation.set(0, ang, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        ribInst.setMatrixAt(i, dummy.matrix);
      }
      ribInst.instanceMatrix.needsUpdate = true;
      this.pavilionGroup.add(ribInst);
    } else if (style === 'porcelain_rotunda') {
      // Full grand classical porcelain rotunda ring with open airy colonnade & domed rib halo
      const R = 5.85;
      const colH = 4.25;
      const colCount = 12;
      const colGeo = this.makeTurnedColumnGeo(colH, 0.14, 20);
      const colInst = new THREE.InstancedMesh(colGeo, porcelainMat, colCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < colCount; i++) {
        const ang = (i / colCount) * Math.PI * 2;
        dummy.position.set(Math.sin(ang) * R, 0.04, Math.cos(ang) * R);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        colInst.setMatrixAt(i, dummy.matrix);
      }
      colInst.instanceMatrix.needsUpdate = true;
      this.pavilionGroup.add(colInst);

      const entablature = new THREE.Mesh(new THREE.TorusGeometry(R, 0.18, 16, 72), porcelainMat);
      entablature.rotation.x = Math.PI / 2;
      entablature.position.y = colH + 0.06;
      this.pavilionGroup.add(entablature);

      const goldRing = new THREE.Mesh(new THREE.TorusGeometry(R - 0.04, 0.036, 12, 72), goldMat);
      goldRing.rotation.x = Math.PI / 2;
      goldRing.position.y = colH - 0.10;
      this.pavilionGroup.add(goldRing);

      const crownOculus = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.065, 14, 56), goldMat);
      crownOculus.rotation.x = Math.PI / 2;
      crownOculus.position.y = colH + 1.55;
      this.pavilionGroup.add(crownOculus);

      // Sweeping curved dome ribs linking entablature to sky oculus
      const ribMat = goldMat;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.sin(ang) * R, colH + 0.06, Math.cos(ang) * R),
          new THREE.Vector3(Math.sin(ang) * (R * 0.68), colH + 1.08, Math.cos(ang) * (R * 0.68)),
          new THREE.Vector3(Math.sin(ang) * 2.15, colH + 1.55, Math.cos(ang) * 2.15),
        ]);
        const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.042, 8, false), ribMat);
        this.pavilionGroup.add(rib);
      }
    } else if (style === 'cloud_garden') {
      // Sculpted airy cloud-garden twin gazebo arches + floating pearl cloud plinths
      const archR = 2.95;
      for (const [zPos, yOff] of [[-4.85, 0], [-5.65, 0.35]] as const) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(archR, 0.09, 14, 52, Math.PI), porcelainMat);
        arch.position.set(0, 1.5 + yOff, zPos);
        this.pavilionGroup.add(arch);

        const trim = new THREE.Mesh(new THREE.TorusGeometry(archR - 0.10, 0.022, 10, 52, Math.PI), goldMat);
        trim.position.set(0, 1.5 + yOff, zPos + 0.04);
        this.pavilionGroup.add(trim);
      }

      // Flanking slender porcelain piers
      const pierGeo = this.makeTurnedColumnGeo(1.58, 0.11, 18);
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(pierGeo, porcelainMat);
        p.position.set(side * archR, 0.04, -4.85);
        this.pavilionGroup.add(p);
      }

      // Soft pastel floating cloud pillows ringing outside the terrace (single InstancedMesh)
      const cloudGeo = new THREE.IcosahedronGeometry(1.15, 2);
      const cloudMat = new THREE.MeshStandardMaterial({
        color: 0xfff6fa,
        roughness: 0.90,
        metalness: 0.0,
        emissive: 0xffe4ee,
        emissiveIntensity: 0.22,
      });
      const cloudCount = 14;
      const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < cloudCount; i++) {
        const ang = (i / cloudCount) * Math.PI * 2 + 0.25;
        const dist = 7.8 + (i % 3) * 1.4;
        dummy.position.set(Math.sin(ang) * dist, -0.55 + (i % 2) * 0.32, Math.cos(ang) * dist);
        dummy.rotation.set(0, ang, 0);
        dummy.scale.set(1.6 + (i % 3) * 0.55, 0.48 + (i % 2) * 0.18, 1.35 + (i % 3) * 0.42);
        dummy.updateMatrix();
        cloudInst.setMatrixAt(i, dummy.matrix);
      }
      cloudInst.instanceMatrix.needsUpdate = true;
      this.pavilionGroup.add(cloudInst);
    } else if (style === 'shinkai_terrace') {
      // Minimalist Makoto Shinkai rooftop overlook railing & delicate twin corner lantern arches
      const archGeo = new THREE.TorusGeometry(1.35, 0.048, 12, 36, Math.PI);
      const postGeo = this.makeTurnedColumnGeo(2.85, 0.068, 16);
      for (const side of [-1, 1]) {
        const xC = side * 4.45;
        const zC = -3.85;
        const rot = side * -0.48;
        const g = new THREE.Group();
        g.position.set(xC, 0.04, zC);
        g.rotation.y = rot;
        for (const s2 of [-1, 1]) {
          const p = new THREE.Mesh(postGeo, porcelainMat);
          p.position.set(s2 * 1.35, 0, 0);
          g.add(p);
        }
        const a = new THREE.Mesh(archGeo, goldMat);
        a.position.y = 2.85;
        g.add(a);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), glowMat);
        orb.position.set(0, 3.82, 0);
        g.add(orb);
        this.pavilionGroup.add(g);
      }
    }
  }

  apply(opts: KawaiiArchitectureOptions) {
    this.envMap = opts.envMap;
    this.maxAniso = opts.maxAniso;
    this.isMobile = opts.isMobile;

    if (this.currentStyle !== opts.style) {
      this.currentStyle = opts.style;
      this.disposeAll();
      if (opts.style !== 'none') {
        const porcelainMat = this.createPorcelainMaterial(6, 1, opts.hdTextureRelief);
        const goldMat = this.createRoseGoldMaterial();
        const glowMat = this.createLanternGlowMaterial();

        this.buildPavilion(opts.style, porcelainMat, goldMat, glowMat);
        this.buildBalustrade(6.32, 1.38, porcelainMat, goldMat);
        this.buildSakuraTrees(
          [
            { x: -4.95, z: -4.25, scale: 1.05, rotY: 0.45 },
            { x: 4.95, z: -4.25, scale: 1.02, rotY: -0.65 },
            { x: -6.10, z: -0.35, scale: 0.90, rotY: 1.35 },
            { x: 6.10, z: -0.35, scale: 0.92, rotY: -1.42 },
          ],
          goldMat
        );
        this.buildLanternSconces(5.62, 6, goldMat, glowMat);
      }
    }

    this.group.visible = opts.style !== 'none';
    this.group.scale.setScalar(THREE.MathUtils.clamp(opts.archScale, 0.78, 1.28));
    this.balustradeGroup.visible = opts.style !== 'none' && opts.balustradeVisible;
    this.treesGroup.visible = opts.style !== 'none' && opts.sakuraTreesVisible;
    this.lanternGroup.visible = opts.style !== 'none';

    const relief = THREE.MathUtils.clamp(opts.hdTextureRelief, 0, 2.0);
    for (const m of this.porcelainMats) {
      m.normalScale.set(0.85 * relief, 0.85 * relief);
      m.envMap = this.envMap;
    }
    const priCol = new THREE.Color(opts.primaryColor || '#f9a8d4');
    const secCol = new THREE.Color(opts.secondaryColor || '#fde6d2');
    for (const m of this.lanternGlowMats) {
      m.emissive.copy(secCol).lerp(new THREE.Color(0xffd2b8), 0.45);
      m.emissiveIntensity = THREE.MathUtils.clamp(opts.lanternWarmth, 0, 2.5) * 1.15;
    }
    if (this.blossomInst) {
      const bm = this.blossomInst.material as THREE.MeshStandardMaterial;
      bm.emissive.copy(priCol).lerp(new THREE.Color(0xffc9df), 0.65);
    }
    for (const m of this.trimMetalMats) {
      m.envMap = this.envMap;
    }
  }

  dispose() {
    this.hdReadyBound = false;
    this.disposeAll();
  }
}
