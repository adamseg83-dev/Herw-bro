// SPDX-License-Identifier: MIT
// Tiru kerja MME di dalam three.js: pilih technique, isi uniform, lukis offscreen render target.
// BELUM DITEST atas app MMD sebenar atau dibandingkan dengan MMD di PC.
import * as THREE from 'three';
import { resolvePath } from './preprocessor';
import type { EffectInfo, TechniqueInfo, PassInfo, UniformInfo, Value, OffscreenInfo } from './types';
import type { Pack } from './package';

export interface MaterialInfo {
  diffuse: THREE.Color; alpha: number; ambient: THREE.Color; specular: THREE.Color; specularPower: number;
  map: THREE.Texture | null; sphere: THREE.Texture | null; toon: THREE.Texture | null;
  sphereAdd: boolean; edgeColor: THREE.Vector4; subset: number;
}

/** Semua yang converter tak boleh tahu sendiri: datang daripada app. */
export interface Host {
  renderer: THREE.WebGLRenderer;
  camera: THREE.Camera;
  /** WAJIB disesuaikan: material app MMD (ShaderMaterial) simpan data di tempat sendiri. */
  getMaterialInfo?(m: THREE.Material, mesh: THREE.Mesh, subset: number): MaterialInfo;
  /** Cahaya MMD. Nilai asal = default MMD: arah (-0.5,-1,0.5) kiri, warna 154/255. */
  light?: { direction: THREE.Vector3; color: THREE.Color };
  /** Nilai accessory / morph / bone. Pulangkan undefined untuk guna kelakuan asal. */
  getControl?(name: string, item: string | undefined, self: THREE.Object3D): number | THREE.Vector3 | THREE.Matrix4 | undefined;
  time?(): number;
}

const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
white.needsUpdate = true;

export function defaultMaterialInfo(m: THREE.Material, _mesh: THREE.Mesh, subset: number): MaterialInfo {
  const x = m as any, mmd = x.userData?.mmd ?? {};
  const map: THREE.Texture | null = x.map ?? x.uniforms?.map?.value ?? null;
  const diffuse: THREE.Color = mmd.diffuse ?? x.color ?? x.uniforms?.diffuse?.value ?? new THREE.Color(1, 1, 1);
  return {
    diffuse, alpha: mmd.alpha ?? m.opacity, ambient: mmd.ambient ?? diffuse.clone().multiplyScalar(0.4),
    specular: mmd.specular ?? new THREE.Color(0, 0, 0), specularPower: mmd.shininess ?? 5, map,
    sphere: mmd.sphere ?? null, toon: mmd.toon ?? x.gradientMap ?? null, sphereAdd: mmd.sphereAdd ?? false,
    edgeColor: mmd.edgeColor ?? new THREE.Vector4(0, 0, 0, 1), subset,
  };
}

export class FxPack {
  readonly textures = new Map<string, THREE.Texture>();
  readonly targets = new Map<string, { rt: THREE.WebGLRenderTarget; info: OffscreenInfo; file: string }>();
  /** nilai parameter yang pengguna ubah: kunci "fail:nama" */
  params = new Map<string, Value>();
  private created: THREE.Material[] = [];

  constructor(readonly pack: Pack, readonly host: Host) {
    for (const e of Object.values(pack.manifest.effects)) for (const info of e.offscreen) {
      if (this.targets.has(info.name)) continue;
      const float = /16F|32F/.test(info.format);
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: float ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: true });
      this.targets.set(info.name, { rt, info, file: e.file });
    }
  }

  setParam(file: string, name: string, v: Value) { this.params.set(`${file}:${name}`, v); }
  getParam(file: string, name: string): Value {
    return this.params.get(`${file}:${name}`) ?? this.pack.manifest.effects[file].params.find(p => p.name === name)!.def;
  }

  /** Mesti dipanggil (await) sebelum lukis, supaya texture .png dalam pakej siap dimuat. */
  async loadTextures() {
    for (const e of Object.values(this.pack.manifest.effects))
      for (const u of e.techniques.flatMap(t => t.passes.flatMap(p => p.uniforms))) {
        const res = u.texture?.resource;
        if (!res || this.textures.has(e.file + '|' + res)) continue;
        const path = resolvePath(this.pack.files, e.file, res);
        if (!path || !/\.(png|jpe?g|bmp)$/i.test(path)) continue;   // .dds/.tga BELUM disokong
        const bmp = await createImageBitmap(new Blob([this.pack.files.get(path)! as BlobPart]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        const tex = new THREE.Texture(bmp);
        tex.flipY = false; tex.needsUpdate = true;
        this.textures.set(e.file + '|' + res, tex);
      }
  }

  private selectTechnique(e: EffectInfo, mmdPass: string, mi: MaterialInfo): TechniqueInfo | undefined {
    const ok = (want: boolean | undefined, has: boolean) => want === undefined || want === has;
    const inSubset = (s?: string) => !s || s.split(',').some(part => {
      const [a, b] = part.split('-');
      return b === undefined ? +a === mi.subset : mi.subset >= +a && (b === '' || mi.subset <= +b);
    });
    // Macam MME: technique PERTAMA yang sepadan menang.
    return e.techniques.find(t => t.mmdPass === mmdPass && ok(t.useTexture, !!mi.map) && ok(t.useSphereMap, !!mi.sphere) && ok(t.useToon, !!mi.toon) && inSubset(t.subset));
  }

  /** Bina ShaderMaterial untuk satu pass. */
  material(file: string, pass: PassInfo, source: THREE.Material, mesh: THREE.Mesh, subset: number, owner?: THREE.Object3D, self: THREE.Mesh = mesh): THREE.ShaderMaterial {
    const uniforms: Record<string, THREE.IUniform> = { fx_vpos_h: { value: 1 } };
    for (const u of pass.uniforms) uniforms[u.name] = { value: null };
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: pass.vertex, fragmentShader: pass.fragment, uniforms });
    applyStates(mat, pass.states, source);
    mat.userData.fx = { file, pass, source, subset, owner, self };
    mat.onBeforeRender = (_r, _s, camera, _g, object) => this.update(mat, object as THREE.Mesh, camera);
    mat.name = `${file}#${pass.name}`;
    this.created.push(mat);
    return mat;
  }

  private update(mat: THREE.ShaderMaterial, mesh: THREE.Mesh, camera: THREE.Camera) {
    const { file, pass, source, subset, owner, self } = mat.userData.fx as { file: string; pass: PassInfo; source: THREE.Material; subset: number; owner?: THREE.Object3D; self: THREE.Mesh };
    const mi = (this.host.getMaterialInfo ?? defaultMaterialInfo)(source, mesh, subset);
    const size = this.host.renderer.getRenderTarget() ?? null;
    const vp = size ? new THREE.Vector2(size.width, size.height) : this.host.renderer.getDrawingBufferSize(new THREE.Vector2());
    mat.uniforms.fx_vpos_h.value = vp.y;
    const flips = new Map<string, boolean>();
    for (const u of pass.uniforms) {
      let v: unknown;
      if (u.kind === 'param') v = toUniform(u.type, this.getParam(file, u.name) ?? 0);
      else if (u.kind === 'builtin') v = this.builtin(u, mi, mesh, camera, vp);
      else if (u.kind === 'control') v = this.control(u, self, owner);
      else if (u.kind === 'texture') {
        const tex = this.texture(file, u, mi);
        flips.set(u.name + '_flip', !!(tex.flipY || tex.userData.fxRenderTarget));
        v = tex;
      } else continue;
      mat.uniforms[u.name].value = v;
    }
    for (const [k, f] of flips) mat.uniforms[k].value = f;
    mat.uniformsNeedUpdate = true;
  }

  private texture(file: string, u: UniformInfo, mi: MaterialInfo): THREE.Texture {
    const t = u.texture!;
    if (t.semantic === 'MATERIALTEXTURE') return mi.map ?? white;
    if (t.semantic === 'MATERIALSPHEREMAP') return mi.sphere ?? white;
    if (t.semantic === 'MATERIALTOONTEXTURE') return mi.toon ?? white;
    const target = this.targets.get(t.ref);
    if (target) { target.rt.texture.userData.fxRenderTarget = true; return target.rt.texture; }
    const tex = t.resource ? this.textures.get(file + '|' + t.resource) : undefined;
    if (!tex) return white;
    const wrap = (s?: string) => (s?.toUpperCase() === 'WRAP' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping);
    tex.wrapS = wrap(t.state.addressu); tex.wrapT = wrap(t.state.addressv);
    return tex;
  }

  private builtin(u: UniformInfo, mi: MaterialInfo, mesh: THREE.Mesh, camera: THREE.Camera, vp: THREE.Vector2): unknown {
    const sem = u.semantic!;
    const light = this.host.light ?? { direction: new THREE.Vector3(-0.5, -1, -0.5).normalize(), color: new THREE.Color().setScalar(154 / 255) };
    const isLight = /light/i.test(u.object ?? '');
    const m = /^(WORLDVIEWPROJECTION|WORLDVIEW|VIEWPROJECTION|WORLD|VIEW|PROJECTION)(INVERSE)?(TRANSPOSE)?$/.exec(sem);
    if (m) {
      // BELUM DITEST: LightWorldViewProjection (self-shadow) -> identiti.
      if (isLight) return new THREE.Matrix4();
      const out = new THREE.Matrix4();
      if (m[1].includes('PROJECTION')) out.copy(camera.projectionMatrix);
      if (m[1].includes('VIEW')) out.multiply(camera.matrixWorldInverse);
      if (m[1].includes('WORLD')) out.multiply(mesh.matrixWorld);
      if (m[2]) out.invert();
      if (m[3]) out.transpose();
      return out;
    }
    const v3 = (c: THREE.Color) => new THREE.Vector3(c.r, c.g, c.b);
    const v4 = (c: THREE.Color, a: number) => new THREE.Vector4(c.r, c.g, c.b, a);
    const as = (vec: THREE.Vector3) => (u.type === 'vec4' ? new THREE.Vector4(vec.x, vec.y, vec.z, 1) : vec);
    // Kelakuan MME untuk objek PMX (nampak pelik tapi betul): cahaya "diffuse" = 0, cahaya "ambient" = warna lampu,
    // material AMBIENT = diffuse PMX, material EMISSIVE = ambient PMX. BELUM disahkan lawan MMD PC.
    switch (sem) {
      case 'DIFFUSE': return isLight ? as(new THREE.Vector3()) : u.type === 'vec4' ? v4(mi.diffuse, mi.alpha) : v3(mi.diffuse);
      case 'AMBIENT': return as(v3(isLight ? light.color : mi.diffuse));
      case 'EMISSIVE': return as(v3(mi.ambient));
      case 'SPECULAR': return as(v3(isLight ? light.color : mi.specular));
      case 'SPECULARPOWER': return mi.specularPower;
      case 'TOONCOLOR': return as(new THREE.Vector3(0.8, 0.8, 0.8));
      case 'EDGECOLOR': return mi.edgeColor;
      case 'GROUNDSHADOWCOLOR': return new THREE.Vector4(0, 0, 0, 0.5);
      case 'DIRECTION': return as(light.direction.clone());
      case 'POSITION': return as(isLight ? light.direction.clone().multiplyScalar(-1000) : new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld));
      case 'VIEWPORTPIXELSIZE': return vp;
      case 'TIME': return this.host.time?.() ?? performance.now() / 1000;
      case 'ELAPSEDTIME': return 1 / 60;
      case 'ADDINGTEXTURE': case 'ADDINGSPHERETEXTURE': return new THREE.Vector4(0, 0, 0, 0);
      case 'MULTIPLYINGTEXTURE': case 'MULTIPLYINGSPHERETEXTURE': return new THREE.Vector4(1, 1, 1, 1);
      case 'USE_TEXTURE': return !!mi.map;
      case 'USE_SPHEREMAP': return !!mi.sphere;
      case 'USE_TOON': return !!mi.toon;
      case 'SPADD': return mi.sphereAdd;
      case 'TRANSP': return mi.alpha < 1;
      default: return toUniform(u.type, 0);
    }
  }

  private control(u: UniformInfo, mesh: THREE.Mesh, owner?: THREE.Object3D): unknown {
    const { name, item } = u.control!;
    const target = name === '(OffscreenOwner)' ? owner ?? mesh : mesh;
    let v = this.host.getControl?.(name, item, target);
    if (v === undefined) {
      if (name === '(self)' || name === '(OffscreenOwner)') {
        const bone = item ? (target as THREE.SkinnedMesh).skeleton?.bones.find(b => b.name === item) : undefined;
        if (bone) v = bone.matrixWorld;
        else if (!item) v = target.matrixWorld;
        else v = item === 'Tr' || item === 'Si' ? 1 : 0;
      } else v = 0;
    }
    if (u.type === 'mat4') return v instanceof THREE.Matrix4 ? v : new THREE.Matrix4();
    if (u.type === 'vec3' || u.type === 'vec4') {
      const p = v instanceof THREE.Matrix4 ? new THREE.Vector3().setFromMatrixPosition(v) : v instanceof THREE.Vector3 ? v : new THREE.Vector3().setScalar(Number(v));
      return u.type === 'vec4' ? new THREE.Vector4(p.x, p.y, p.z, 1) : p;
    }
    return typeof v === 'number' ? (u.type === 'bool' ? v !== 0 : v) : 0;
  }

  /**
   * Gantikan material satu mesh dengan material .fx. Pulangkan fungsi untuk buang semula.
   * Pass kedua dan seterusnya dilukis oleh salinan mesh (kongsi geometry & tulang).
   */
  apply(mesh: THREE.Mesh, file: string, mmdPass = 'object', owner?: THREE.Object3D): () => void {
    const e = this.pack.manifest.effects[file];
    if (!e) throw new Error('effect tiada dalam pakej: ' + file);
    const original = mesh.material;
    const sources = Array.isArray(original) ? original : [original];
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    const extra: THREE.Mesh[] = [];
    const made: THREE.Material[] = [];
    const chosen = sources.map((src, i) => {
      const mi = (this.host.getMaterialInfo ?? defaultMaterialInfo)(src, mesh, i);
      // Tiada technique sepadan -> kekalkan material asal. Technique kosong -> sengaja tak lukis.
      const t = this.selectTechnique(e, mmdPass, mi) ?? (mmdPass === 'object_ss' ? this.selectTechnique(e, 'object', mi) : undefined);
      if (!t) return null;
      const geometryPasses: THREE.Material[] = [];
      t.passes.forEach((p, order) => {
        if (!p.drawBuffer) {
          const m = this.material(file, p, src, mesh, i, owner);
          geometryPasses.push(m); made.push(m);
          return;
        }
        // "Draw=Buffer" BUKAN lukis model: ia lukis satu segi empat (quad) yang vertex shader letak sendiri.
        // (WF_XShadow guna cara ini untuk bayang X di bawah kaki.)
        const m = this.material(file, p, src, mesh, i, owner, mesh);
        m.side = THREE.DoubleSide;
        made.push(m);
        const q = new THREE.Mesh(quad(), m);
        q.renderOrder = mesh.renderOrder + order * 0.001;
        q.frustumCulled = false;
        q.userData.fxCopy = true;
        extra.push(q);
      });
      return geometryPasses;
    });
    const layer = (n: number) => {
      const mats = sources.map((src, i) => (chosen[i] ? chosen[i]![n] ?? hidden : n === 0 ? src : hidden));
      return Array.isArray(original) ? mats : mats[0];
    };
    const count = Math.max(1, ...chosen.map(c => c?.length ?? 0));
    mesh.userData.fxOriginal ??= original;
    mesh.material = layer(0);
    for (let n = 1; n < count; n++) {
      let copy: THREE.Mesh;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        const s = mesh as THREE.SkinnedMesh;
        const c = new THREE.SkinnedMesh(s.geometry, layer(n));
        c.bind(s.skeleton, s.bindMatrix);
        copy = c;
      } else copy = new THREE.Mesh(mesh.geometry, layer(n));
      copy.morphTargetInfluences = mesh.morphTargetInfluences;
      copy.renderOrder = mesh.renderOrder + n * 0.001;
      copy.frustumCulled = false;
      copy.userData.fxCopy = true;
      extra.push(copy);
    }
    for (const c of extra) mesh.add(c);
    return () => {
      mesh.material = original;
      delete mesh.userData.fxOriginal;
      for (const c of extra) mesh.remove(c);
      for (const m of made) m.dispose();
      hidden.dispose();
    };
  }

  private cache = new WeakMap<THREE.Mesh, Map<string, { material: THREE.Material | THREE.Material[]; copies: THREE.Object3D[] }>>();

  /**
   * Lukis semua OFFSCREENRENDERTARGET (contoh: pantulan lantai). Panggil SETIAP FRAME, SEBELUM render utama.
   * owner = objek yang pegang effect (lantai cermin). Ia disorok ("self = hide").
   * AMARAN PRESTASI: setiap target = satu lagi render penuh scene. Matikan yang tak perlu (only).
   */
  renderOffscreen(scene: THREE.Scene, camera: THREE.Camera, owner: THREE.Object3D, only?: string[]) {
    const r = this.host.renderer;
    const prevTarget = r.getRenderTarget(), prevColor = r.getClearColor(new THREE.Color()), prevAlpha = r.getClearAlpha();
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    scene.updateMatrixWorld();
    for (const [name, t] of this.targets) {
      if (only && !only.includes(name)) continue;
      t.rt.setSize(Math.max(1, Math.round(size.x * t.info.ratio[0])), Math.max(1, Math.round(size.y * t.info.ratio[1])));
      const restore: (() => void)[] = [];
      const meshes: THREE.Mesh[] = [];
      scene.traverse(o => { if ((o as THREE.Mesh).isMesh && !o.userData.fxCopy) meshes.push(o as THREE.Mesh); });
      for (const mesh of meshes) {
        const isOwner = mesh === owner;
        const objName: string = mesh.userData.fxName ?? mesh.name;
        const rule = t.info.defaultEffect.find(([p]) => (p === 'self' ? isOwner : glob(p, objName)));
        const target = rule && !/^(hide|none)$/i.test(rule[1]) ? resolvePath(this.pack.files, t.file, rule[1]) : null;
        const was = mesh.visible, original = mesh.material;
        const kids = mesh.children.filter(c => c.userData.fxCopy);
        const kidsWas = kids.map(k => k.visible);
        kids.forEach(k => (k.visible = false));
        restore.push(() => { mesh.visible = was; mesh.material = original; kids.forEach((k, i) => (k.visible = kidsWas[i])); });
        if (rule && /^none$/i.test(rule[1])) continue;                 // "none" = lukis seperti biasa
        if (!target || isOwner) { mesh.material = []; continue; }        // "hide" = jangan lukis
        let byKey = this.cache.get(mesh);
        if (!byKey) this.cache.set(mesh, (byKey = new Map()));
        const key = name + '|' + target;
        let entry = byKey.get(key);
        if (!entry) {
          // Bina daripada material ASAL, bukan material .fx yang mungkin sedang terpasang.
          const had = mesh.userData.fxOriginal;
          mesh.material = had ?? original;
          const before = new Set(mesh.children);
          this.apply(mesh, target, 'object', owner);
          entry = { material: mesh.material, copies: mesh.children.filter(c => !before.has(c)) };
          for (const c of entry.copies) mesh.remove(c);
          if (!had) delete mesh.userData.fxOriginal;
          mesh.material = original;
          byKey.set(key, entry);
        }
        mesh.material = entry.material;
        for (const c of entry.copies) mesh.add(c);
        const added = entry.copies;
        restore.push(() => added.forEach(c => mesh.remove(c)));
      }
      r.setRenderTarget(t.rt);
      r.setClearColor(new THREE.Color(t.info.clearColor[0], t.info.clearColor[1], t.info.clearColor[2]), t.info.clearColor[3]);
      r.clear();
      const bg = scene.background;
      scene.background = null;
      r.render(scene, camera);
      scene.background = bg;
      for (const f of restore.reverse()) f();
    }
    r.setRenderTarget(prevTarget);
    r.setClearColor(prevColor, prevAlpha);
  }

  dispose() {
    for (const t of this.targets.values()) t.rt.dispose();
    for (const t of this.textures.values()) t.dispose();
    for (const m of this.created) m.dispose();
  }
}

let quadGeometry: THREE.PlaneGeometry | undefined;
/** Quad -1..1 dengan UV ikut D3D (V=0 di atas). */
function quad() {
  if (!quadGeometry) {
    quadGeometry = new THREE.PlaneGeometry(2, 2);
    const uv = quadGeometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  }
  return quadGeometry;
}

const glob = (pattern: string, name: string) =>
  new RegExp('^' + pattern.split('*').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i').test(name);

function toUniform(type: string, v: Value): unknown {
  const a = Array.isArray(v) ? v : [Number(v)];
  const at = (i: number) => a[i] ?? a[0];
  if (type === 'vec2') return new THREE.Vector2(at(0), at(1));
  if (type === 'vec3') return new THREE.Vector3(at(0), at(1), at(2));
  if (type === 'vec4') return new THREE.Vector4(at(0), at(1), at(2), at(3));
  if (type === 'mat3') return new THREE.Matrix3();
  if (type === 'mat4') return new THREE.Matrix4();
  return type === 'bool' ? !!a[0] : a[0];
}

/** Render state D3D9 -> three.js */
function applyStates(m: THREE.ShaderMaterial, s: Record<string, string>, source: THREE.Material) {
  const on = (v?: string) => !!v && /^(true|1)$/i.test(v);
  const factor: Record<string, THREE.BlendingDstFactor> = {
    ZERO: THREE.ZeroFactor, ONE: THREE.OneFactor, SRCALPHA: THREE.SrcAlphaFactor, INVSRCALPHA: THREE.OneMinusSrcAlphaFactor,
    SRCCOLOR: THREE.SrcColorFactor, INVSRCCOLOR: THREE.OneMinusSrcColorFactor, DESTALPHA: THREE.DstAlphaFactor, DESTCOLOR: THREE.DstColorFactor,
    INVDESTALPHA: THREE.OneMinusDstAlphaFactor, INVDESTCOLOR: THREE.OneMinusDstColorFactor,
  };
  m.side = source.side;
  const cull = s.cullmode?.toUpperCase();
  if (cull === 'NONE') m.side = THREE.DoubleSide;
  // MMD hidupkan alpha blending secara default.
  m.transparent = true;
  m.blending = THREE.CustomBlending;
  m.blendSrc = (factor[s.srcblend?.toUpperCase()] as THREE.BlendingSrcFactor) ?? THREE.SrcAlphaFactor;
  m.blendDst = factor[s.destblend?.toUpperCase()] ?? THREE.OneMinusSrcAlphaFactor;
  if (s.alphablendenable && !on(s.alphablendenable)) { m.blending = THREE.NoBlending; m.transparent = false; }
  if (s.zenable) m.depthTest = on(s.zenable);
  if (s.zwriteenable) m.depthWrite = on(s.zwriteenable);
}
