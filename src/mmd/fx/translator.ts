// SPDX-License-Identifier: MIT
// HLSL (DirectX 9) -> GLSL ES 3.00 untuk three.js (ShaderMaterial, glslVersion GLSL3).
//
// PERATURAN MATRIX (paling senang tersalah, BACA SEBELUM UBAH):
//   D3D guna vektor baris:     hasil = v * M
//   three/GLSL vektor lajur:   hasil = M * v
//   Kita upload matrix three terus. Maka LAJUR ke-i dalam GLSL = BARIS ke-i dalam HLSL.
//   Kesannya:  mul(a, b)      -> (b * a)          untuk SEMUA kes matrix
//              M._41_42_43    -> vec3(M[3][0], M[3][1], M[3][2])   (translation)
//              float3x3(x,y,z)-> mat3(x,y,z)
//   JANGAN tambah transpose() di mana-mana. Ia akan rosakkan tiga-tiga peraturan sekali gus.
import type { Program, Expr, Stmt, Func, Pass, VarDecl, Declarator, Struct } from './parser';
import type { UniformInfo, PassInfo, Value } from './types';

interface Ty { base: 'float' | 'int' | 'bool' | 'void' | 'struct' | 'sampler'; r: number; c: number; name?: string }
interface Val { code: string; ty: Ty; }

const T = (base: Ty['base'], c = 1, r = 1): Ty => ({ base, r, c });
const F = T('float'), B = T('bool'), I = T('int');
const isMat = (t: Ty) => t.r > 1;
const isScalar = (t: Ty) => t.r === 1 && t.c === 1 && t.base !== 'struct' && t.base !== 'sampler' && t.base !== 'void';

export function glslType(t: Ty): string {
  if (t.base === 'struct') return t.name!;
  if (t.base === 'sampler') return 'sampler2D';
  if (t.base === 'void') return 'void';
  if (isMat(t)) return 'mat' + t.c;
  if (t.c === 1) return t.base;
  return (t.base === 'float' ? '' : t.base[0]) + 'vec' + t.c;
}

// Perkataan yang GLSL simpan untuk diri sendiri, atau yang three.js dah declare.
const RESERVED = new Set(('attribute varying uniform layout centroid flat smooth sample patch input output texture filter active common partition ' +
  'superp precision highp mediump lowp invariant sampler coherent volatile restrict readonly writeonly resource atomic_uint noinline ' +
  'public static extern external interface long short half fixed unsigned this goto inline template namespace using cast sizeof ' +
  'position normal uv uv1 modelMatrix viewMatrix projectionMatrix modelViewMatrix normalMatrix cameraPosition isOrthographic ' +
  'transformed objectNormal skinIndex skinWeight mix step fract mod main').split(' '));
export const safe = (n: string) => (RESERVED.has(n) || n.startsWith('gl_') || n.includes('__') || /[^A-Za-z0-9_]/.test(n))
  ? 'h_' + n.replace(/__/g, '_u_').replace(/[^A-Za-z0-9_]/g, c => 'x' + c.charCodeAt(0).toString(16)) : n;

// Bool yang MMD isi sendiri (tiada semantic dalam .fx).
const MMD_BOOLS = new Set(['use_texture', 'use_spheremap', 'use_toon', 'use_subtexture', 'spadd', 'parthf', 'transp', 'opadd']);

export class Translator {
  private structs = new Map<string, Struct>();
  private globals = new Map<string, { d: Declarator; decl: VarDecl }>();
  private funcs = new Map<string, Func[]>();
  warnings = new Set<string>();

  constructor(private prog: Program) {
    for (const s of prog.structs) this.structs.set(s.name, s);
    for (const decl of prog.globals) for (const d of decl.decls) this.globals.set(d.name, { d, decl });
    for (const f of prog.funcs) this.funcs.set(f.name, [...(this.funcs.get(f.name) ?? []), f]);
  }

  type(name: string): Ty {
    if (this.structs.has(name)) return { base: 'struct', r: 1, c: 1, name: safe(name) };
    if (name === 'void') return T('void');
    if (name === 'matrix') return T('float', 4, 4);
    if (name === 'vector') return T('float', 4);
    if (/^sampler/.test(name)) return T('sampler');
    const m = /^(float|half|double|int|uint|dword|bool)([1-4])?(?:x([1-4]))?$/.exec(name);
    if (!m) throw new Error(`jenis belum disokong: ${name}`);
    const base = /float|half|double/.test(m[1]) ? 'float' : m[1] === 'bool' ? 'bool' : 'int';
    if (m[3]) {
      if (m[2] !== m[3] || m[2] === '1') throw new Error(`matrix bukan segi empat sama belum disokong: ${name}`);
      return T('float', +m[3], +m[2]);
    }
    return T(base, m[2] ? +m[2] : 1);
  }

  /** Jana satu pasangan vertex/fragment shader untuk satu pass. */
  pass(pass: Pass, offscreenNames: Set<string>): PassInfo {
    if (!pass.vs || !pass.ps) throw new Error(`pass '${pass.name}' tiada VertexShader/PixelShader (fixed-function belum disokong)`);
    const varyings = new Map<string, Ty>();
    const uniforms = new Map<string, UniformInfo>();
    const vertex = new Stage(this, 'vs', uniforms, varyings, offscreenNames).build(pass.vs.fn, pass.vs.args);
    const fragment = new Stage(this, 'ps', uniforms, varyings, offscreenNames).build(pass.ps.fn, pass.ps.args);
    const script = pass.annot.script;
    return { name: pass.name, vertex, fragment, uniforms: [...uniforms.values()], states: pass.states, drawBuffer: script?.k === 'str' && /Draw=Buffer/i.test(script.v) };
  }

  // Dipakai oleh Stage
  getStruct(n: string) { return this.structs.get(n); }
  getGlobal(n: string) { return this.globals.get(n); }
  getFuncs(n: string) { return this.funcs.get(n); }
}

class Stage {
  private decls: string[] = [];          // uniform, struct, global, fungsi (ikut turutan kebergantungan)
  private init: string[] = [];           // isi fx_init(): pemboleh ubah 'static'
  private done = new Set<string>();
  private scopes: Map<string, { ty: Ty; code: string }>[] = [];
  private retTy: Ty = T('void');
  private building = new Set<string>();

  constructor(private tr: Translator, private stage: 'vs' | 'ps', private uniforms: Map<string, UniformInfo>,
    private varyings: Map<string, Ty>, private offscreen: Set<string>) {}

  // ---------- penukaran jenis ----------
  private cast(v: Val, to: Ty): string {
    const f = v.ty;
    if (to.base === 'struct' || f.base === 'struct') {
      if (to.name === f.name) return v.code;
      throw new Error(`tak boleh tukar ${glslType(f)} ke ${glslType(to)}`);
    }
    if (to.base === 'sampler') return v.code;
    if (f.r === to.r && f.c === to.c && f.base === to.base) return v.code;
    if (isScalar(f)) {
      const s = f.base === to.base ? v.code : `${to.base}(${v.code})`;
      if (isScalar(to)) return s;
      // HLSL isi SEMUA elemen matrix; mat3(x) GLSL hanya isi pepenjuru. Jadi bina ikut lajur.
      if (isMat(to)) return `mat${to.c}(${Array(to.c).fill(`vec${to.c}(${s})`).join(', ')})`;
      return `${glslType(to)}(${s})`;
    }
    if (isScalar(to)) {
      const first = isMat(f) ? `${v.code}[0][0]` : `(${v.code}).x`;
      return f.base === to.base ? first : `${to.base}(${first})`;
    }
    if (isMat(f) && isMat(to) && to.c <= f.c) return `${glslType(to)}(${v.code})`;
    if (!isMat(f) && !isMat(to) && to.c <= f.c) {
      const cut = to.c < f.c ? `(${v.code}).${'xyzw'.slice(0, to.c)}` : v.code;
      return f.base === to.base ? cut : `${glslType(to)}(${cut})`;
    }
    throw new Error(`tak boleh tukar ${glslType(f)} ke ${glslType(to)}: ${v.code}`);
  }

  /** Jenis sepunya: skalar ikut yang besar; dua vektor ikut yang KECIL (peraturan HLSL). */
  private common(list: Val[], base?: Ty['base']): Ty {
    let c = 1, r = 1;
    const vecs = list.filter(v => !isScalar(v.ty));
    if (vecs.length) { c = Math.min(...vecs.map(v => v.ty.c)); r = Math.min(...vecs.map(v => v.ty.r)); }
    const b = base ?? (list.some(v => v.ty.base === 'float') ? 'float' : 'int');
    return T(b, c, r);
  }
  private cond(e: Expr): string {
    const v = this.expr(e);
    return this.cast({ code: v.ty.base === 'bool' ? v.code : `(${v.code} != ${v.ty.base === 'int' ? '0' : '0.0'})`, ty: isScalar(v.ty) ? B : T('bool', v.ty.c) }, B);
  }
  private zero(t: Ty): string {
    if (t.base === 'struct') {
      const s = [...this.tr['structs'].values()].find(x => safe(x.name) === t.name)!;
      return `${t.name}(${s.fields.map(f => this.zero(this.tr.type(f.type))).join(', ')})`;
    }
    const z = t.base === 'int' ? '0' : t.base === 'bool' ? 'false' : '0.0';
    return isScalar(t) ? z : `${glslType(t)}(${z})`;
  }

  // ---------- simbol ----------
  private needStruct(name: string) {
    const s = this.tr.getStruct(name);
    if (!s || this.done.has('s:' + name)) return;
    this.done.add('s:' + name);
    this.decls.push(`struct ${safe(name)} { ${s.fields.map(f => `${glslType(this.tr.type(f.type))} ${safe(f.name)};`).join(' ')} };`);
  }
  private typeOf(name: string): Ty { this.needStruct(name); return this.tr.type(name); }

  private local(name: string) {
    for (let i = this.scopes.length - 1; i >= 0; i--) { const x = this.scopes[i].get(name); if (x) return x; }
    return undefined;
  }

  private global(name: string): Val | null {
    const g = this.tr.getGlobal(name);
    if (!g) return null;
    const { d, decl } = g, sn = safe(name);
    if (/^(texture|Texture2D)/.test(decl.type)) return { code: sn, ty: T('sampler') };
    if (d.array) throw new Error(`array global belum disokong: ${name}`);
    const ty = this.typeOf(decl.type);
    if (ty.base === 'sampler') return this.sampler(name);
    const isStatic = decl.quals.includes('static') || decl.quals.includes('const');
    if (!this.done.has(name)) {
      this.done.add(name);
      if (isStatic) {
        // 'static' dikira semula setiap shader (boleh bergantung pada uniform), jadi letak dalam fx_init().
        const saved = this.scopes; this.scopes = [];
        const code = d.init ? this.initValue(d.init, ty) : this.zero(ty);
        this.scopes = saved;
        this.decls.push(`${glslType(ty)} ${sn};`);
        this.init.push(`${sn} = ${code};`);
      } else {
        this.decls.push(`uniform ${glslType(ty)} ${sn};`);
        const obj = d.annot.object?.k === 'str' ? d.annot.object.v : undefined;
        const cname = d.annot.name?.k === 'str' ? d.annot.name.v : undefined;
        const item = d.annot.item?.k === 'str' ? d.annot.item.v : undefined;
        const sem = d.semantic?.toUpperCase();
        const info: UniformInfo = { name: sn, source: name, type: glslType(ty), kind: 'param' };
        if (sem === 'CONTROLOBJECT' || (cname && !sem) || (sem && cname)) { info.kind = 'control'; info.control = { name: cname!, item }; info.semantic = sem; }
        else if (sem) { info.kind = 'builtin'; info.semantic = sem; info.object = obj; }
        else if (MMD_BOOLS.has(name)) { info.kind = 'builtin'; info.semantic = name.toUpperCase(); }
        this.uniforms.set(sn, info);
      }
    }
    return { code: sn, ty };
  }

  /** sampler = uniform sampler2D + bool "perlu terbalikkan V" (lihat fx_tex2D). */
  private sampler(name: string): Val {
    const { d, decl } = this.tr.getGlobal(name)!;
    const sn = safe(name);
    if (!this.done.has(name)) {
      this.done.add(name);
      this.decls.push(`uniform sampler2D ${sn};`, `uniform bool ${sn}_flip;`);
      const ref = d.state?.texture ?? '';
      const tex = ref ? this.tr.getGlobal(ref) : undefined;
      const res = tex?.d.annot.resourcename;
      if (d.semantic?.startsWith('register:')) this.tr.warnings.add(`sampler ${name} (${d.semantic}) ialah shadow map MMD; runtime ini tiada self-shadow`);
      this.uniforms.set(sn, {
        name: sn, source: name, type: 'sampler2D', kind: 'texture',
        texture: { ref: ref || name, semantic: tex?.d.semantic?.toUpperCase() ?? (d.semantic?.startsWith('register:') ? 'SHADOWMAP' : undefined),
          resource: res?.k === 'str' ? res.v : undefined, offscreen: this.offscreen.has(ref), state: d.state ?? {} },
      });
      this.uniforms.set(sn + '_flip', { name: sn + '_flip', source: name, type: 'bool', kind: 'flip' });
      void decl;
    }
    return { code: sn, ty: T('sampler') };
  }

  private initValue(e: Expr, ty: Ty): string {
    if (e.k !== 'list') return this.cast(this.expr(e), ty);
    if (ty.base === 'struct') throw new Error('initializer list untuk struct belum disokong');
    return `${glslType(ty)}(${e.items.map(i => this.expr(i).code).join(', ')})`;
  }

  // ---------- ungkapan ----------
  expr(e: Expr): Val {
    switch (e.k) {
      case 'num': {
        const s = e.v;
        if (/^0x/i.test(s)) return { code: String(parseInt(s, 16)), ty: I };
        const isF = /[.eE]|[fFhH]$/.test(s);
        let n = s.replace(/[fFhHuUlL]+$/, '');
        if (isF && !/[.eE]/.test(n)) n += '.0';
        if (n.startsWith('.')) n = '0' + n;
        return { code: n.replace(/\.($|[eE])/, '.0$1'), ty: isF ? F : I };
      }
      case 'str': throw new Error('string dalam kod shader');
      case 'id': {
        if (e.v === 'true' || e.v === 'false') return { code: e.v, ty: B };
        const l = this.local(e.v);
        if (l) return { code: l.code, ty: l.ty };
        const g = this.global(e.v);
        if (g) return g;
        throw new Error(`nama tak dikenali: ${e.v}`);
      }
      case 'member': return this.member(this.expr(e.a), e.name);
      case 'index': {
        const a = this.expr(e.a), i = this.cast(this.expr(e.i), I);
        const ty = isMat(a.ty) ? T('float', a.ty.c) : T(a.ty.base);
        return { code: `${a.code}[${i}]`, ty };
      }
      case 'cast': {
        const to = this.typeOf(e.type);
        // (VS_OUTPUT)0 = isi semua dengan sifar
        if (to.base === 'struct') return { code: this.zero(to), ty: to };
        return { code: this.cast(this.expr(e.a), to), ty: to };
      }
      case 'un': {
        const a = this.expr(e.a);
        if (e.op === '!') return { code: isScalar(a.ty) ? `(!${this.cast(a, B)})` : `not(${this.cast(a, T('bool', a.ty.c))})`, ty: T('bool', a.ty.c) };
        if (e.op === '+') return a;
        if (e.op === '-') { const x = a.ty.base === 'bool' ? this.cast(a, I) : a.code; return { code: `(-${x})`, ty: a.ty.base === 'bool' ? I : a.ty }; }
        if (e.op === '~') return { code: `(~${a.code})`, ty: a.ty };
        const one = a.ty.base === 'int' ? '1' : '1.0';
        if (!isScalar(a.ty)) return { code: `(${a.code} ${e.op[0]}= ${this.cast({ code: one, ty: a.ty.base === 'int' ? I : F }, a.ty)})`, ty: a.ty };
        return { code: e.post ? `${a.code}${e.op}` : `${e.op}${a.code}`, ty: a.ty };
      }
      case 'bin': return this.binary(e);
      case 'assign': {
        const a = this.expr(e.a), b = this.expr(e.b);
        if (e.op === '=') return { code: `${a.code} = ${this.cast(b, a.ty)}`, ty: a.ty };
        const op = e.op[0];
        if (op === '%') return { code: `${a.code} = ${this.cast(this.arith('%', a, b), a.ty)}`, ty: a.ty };
        if (op === '*' && isMat(a.ty) && isMat(b.ty)) return { code: `${a.code} = matrixCompMult(${a.code}, ${this.cast(b, a.ty)})`, ty: a.ty };
        if (a.ty.base === 'float' || a.ty.base === 'int') {
          const to = isScalar(b.ty) ? T(a.ty.base) : a.ty;
          // int += float: kira dalam float dulu, baru potong (macam HLSL)
          if (a.ty.base === 'int' && b.ty.base === 'float') return { code: `${a.code} = ${this.cast(this.arith(op, a, b), a.ty)}`, ty: a.ty };
          return { code: `${a.code} ${e.op} ${this.cast(b, to)}`, ty: a.ty };
        }
        return { code: `${a.code} = ${this.cast(this.arith(op, a, b), a.ty)}`, ty: a.ty };
      }
      case 'cond': {
        const c = this.expr(e.c), a = this.expr(e.a), b = this.expr(e.b);
        const ty = a.ty.base === 'struct' ? a.ty : this.common([a, b], a.ty.base === 'bool' && b.ty.base === 'bool' ? 'bool' : undefined);
        if (!isScalar(c.ty) && c.ty.base !== 'struct') {
          const to = T(ty.base, c.ty.c);
          return { code: `mix(${this.cast(b, to)}, ${this.cast(a, to)}, ${this.cast(c, T('bool', c.ty.c))})`, ty: to };
        }
        return { code: `(${this.cond(e.c)} ? ${this.cast(a, ty)} : ${this.cast(b, ty)})`, ty };
      }
      case 'comma': { const a = this.expr(e.a), b = this.expr(e.b); return { code: `${a.code}, ${b.code}`, ty: b.ty }; }
      case 'call': return this.call(e.name, e.args);
      case 'list': throw new Error('initializer list di tempat tak disokong');
    }
  }

  private member(a: Val, name: string): Val {
    if (a.ty.base === 'struct') {
      const s = [...this.tr['structs'].values()].find(x => safe(x.name) === a.ty.name)!;
      const f = s.fields.find(x => x.name === name);
      if (!f) throw new Error(`struct ${s.name} tiada '${name}'`);
      return { code: `${a.code}.${safe(name)}`, ty: this.typeOf(f.type) };
    }
    if (isMat(a.ty)) {
      const parts = name.match(/_m[0-3][0-3]|_[1-4][1-4]/g);
      if (!parts || parts.join('') !== name) throw new Error(`swizzle matrix tak sah: ${name}`);
      const el = parts.map(x => x[1] === 'm' ? `${a.code}[${x[2]}][${x[3]}]` : `${a.code}[${+x[1] - 1}][${+x[2] - 1}]`);
      return el.length === 1 ? { code: el[0], ty: F } : { code: `vec${el.length}(${el.join(', ')})`, ty: T('float', el.length) };
    }
    if (!/^([xyzw]{1,4}|[rgba]{1,4})$/.test(name)) throw new Error(`swizzle tak sah: ${name}`);
    const ty = T(a.ty.base, name.length);
    if (isScalar(a.ty)) return { code: name.length === 1 ? a.code : `${glslType(ty)}(${a.code})`, ty };
    return { code: `${a.code}.${name}`, ty };
  }

  private binary(e: Expr & { k: 'bin' }): Val {
    // Offset setengah pixel D3D9: float2(0.5,0.5)/ViewportSize. WebGL TAK perlukannya -> jadikan sifar.
    if (e.op === '/' && e.a.k === 'call' && e.a.name === 'float2' && e.a.args.every(x => x.k === 'num' && parseFloat(x.v) === 0.5)
      && e.b.k === 'id' && this.tr.getGlobal(e.b.v)?.d.semantic?.toUpperCase() === 'VIEWPORTPIXELSIZE') {
      return { code: 'vec2(0.0)', ty: T('float', 2) };
    }
    const a = this.expr(e.a), b = this.expr(e.b), op = e.op;
    if (op === '&&' || op === '||') {
      if (isScalar(a.ty) && isScalar(b.ty)) return { code: `(${this.cond(e.a)} ${op} ${this.cond(e.b)})`, ty: B };
      throw new Error(`'${op}' pada vektor belum disokong`);
    }
    if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
      const base = a.ty.base === 'bool' && b.ty.base === 'bool' ? 'bool' : undefined;
      const t = this.common([a, b], base);
      if (isScalar(t)) return { code: `(${this.cast(a, t)} ${op} ${this.cast(b, t)})`, ty: B };
      const fn = { '==': 'equal', '!=': 'notEqual', '<': 'lessThan', '>': 'greaterThan', '<=': 'lessThanEqual', '>=': 'greaterThanEqual' }[op];
      return { code: `${fn}(${this.cast(a, t)}, ${this.cast(b, t)})`, ty: T('bool', t.c) };
    }
    return this.arith(op, a, b);
  }

  private arith(op: string, a: Val, b: Val): Val {
    if (['&', '|', '^', '<<', '>>'].includes(op)) { const t = this.common([a, b], 'int'); return { code: `(${this.cast(a, t)} ${op} ${this.cast(b, t)})`, ty: t }; }
    const t = this.common([a, b]);
    const x = this.cast(a, isScalar(a.ty) ? T(t.base) : t), y = this.cast(b, isScalar(b.ty) ? T(t.base) : t);
    if (op === '%') {
      if (t.base === 'int') return { code: `(${x} % ${y})`, ty: t };
      return { code: `fx_fmod(${this.cast(a, t)}, ${this.cast(b, t)})`, ty: t };
    }
    if (op === '*' && isMat(a.ty) && isMat(b.ty)) return { code: `matrixCompMult(${x}, ${y})`, ty: t };
    return { code: `(${x} ${op} ${y})`, ty: t };
  }

  private call(name: string, argsE: Expr[]): Val {
    // constructor: float3(...), int2(...), float3x3(...)
    if (/^(float|half|double|int|uint|bool)([1-4](x[1-4])?)?$/.test(name)) {
      const ty = this.tr.type(name), args = argsE.map(x => this.expr(x));
      if (args.length === 1) return { code: this.cast(args[0], ty), ty };
      const parts = args.map(v => this.cast(v, T(ty.base, v.ty.c, v.ty.r)));
      return { code: `${glslType(ty)}(${parts.join(', ')})`, ty };
    }
    const user = this.tr.getFuncs(name);
    if (user) return this.userCall(name, user, argsE);

    const a = argsE.map(x => this.expr(x));
    const same = (glsl: string, base: Ty['base'] | undefined = 'float', ret?: (t: Ty) => Ty): Val => {
      const t = this.common(a, base);
      return { code: `${glsl}(${a.map(v => this.cast(v, t)).join(', ')})`, ty: ret ? ret(t) : t };
    };
    switch (name) {
      case 'sin': case 'cos': case 'tan': case 'asin': case 'acos': case 'atan': case 'exp': case 'exp2': case 'log': case 'log2':
      case 'sqrt': case 'floor': case 'ceil': case 'normalize': case 'radians': case 'degrees': case 'pow': case 'round': case 'trunc':
      case 'fwidth': case 'sinh': case 'cosh': case 'tanh': case 'reflect': case 'smoothstep': case 'step':
        return same(name);
      case 'abs': case 'sign': case 'min': case 'max': case 'clamp': return same(name, undefined);
      case 'atan2': return same('atan');
      case 'frac': return same('fract');
      case 'lerp': return same('mix');
      case 'rsqrt': return same('inversesqrt');
      case 'ddx': return same('dFdx');
      case 'ddy': { const v = same('dFdy'); return { code: `(-${v.code})`, ty: v.ty }; }   // paksi Y skrin terbalik
      case 'fmod': return same('fx_fmod');
      case 'log10': { const v = same('log'); return { code: `(${v.code} * 0.4342944819)`, ty: v.ty }; }
      case 'saturate': { const t = this.common(a, 'float'); return { code: `clamp(${this.cast(a[0], t)}, 0.0, 1.0)`, ty: t }; }
      case 'mad': { const t = this.common(a, 'float'), [x, y, z] = a.map(v => this.cast(v, t)); return { code: `(${x} * ${y} + ${z})`, ty: t }; }
      case 'dot': {
        const t = this.common(a, 'float');
        return isScalar(t) ? { code: `(${this.cast(a[0], F)} * ${this.cast(a[1], F)})`, ty: F } : same('dot', 'float', () => F);
      }
      case 'length': return same('length', 'float', () => F);
      case 'distance': return same('distance', 'float', () => F);
      case 'cross': { const t = T('float', 3); return { code: `cross(${this.cast(a[0], t)}, ${this.cast(a[1], t)})`, ty: t }; }
      case 'refract': { const t = this.common(a.slice(0, 2), 'float'); return { code: `refract(${this.cast(a[0], t)}, ${this.cast(a[1], t)}, ${this.cast(a[2], F)})`, ty: t }; }
      case 'transpose': return { code: `transpose(${a[0].code})`, ty: a[0].ty };
      case 'determinant': return { code: `determinant(${a[0].code})`, ty: F };
      case 'isnan': return { code: `isnan(${a[0].code})`, ty: T('bool', a[0].ty.c) };
      case 'any': case 'all': {
        const v = a[0];
        if (isScalar(v.ty)) return { code: this.cast(v, B), ty: B };
        return { code: `${name}(${this.cast(v, T('bool', v.ty.c))})`, ty: B };
      }
      case 'mul': {
        const [x, y] = a;
        if (isScalar(x.ty) || isScalar(y.ty)) return this.arith('*', x, y);
        if (isMat(y.ty) && !isMat(x.ty)) { const vt = T('float', y.ty.c); return { code: `(${y.code} * ${this.cast(x, vt)})`, ty: vt }; }
        if (isMat(x.ty) && !isMat(y.ty)) { const vt = T('float', x.ty.c); return { code: `(${this.cast(y, vt)} * ${x.code})`, ty: vt }; }
        if (isMat(x.ty)) { const t = this.common(a, 'float'); return { code: `(${this.cast(y, t)} * ${this.cast(x, t)})`, ty: t }; }
        const t = this.common(a, 'float');
        return { code: `dot(${this.cast(x, t)}, ${this.cast(y, t)})`, ty: F };
      }
      case 'clip': {
        if (this.stage !== 'ps') throw new Error('clip() dalam vertex shader');
        const v = a[0], x = this.cast(v, T('float', v.ty.c, v.ty.r));
        const test = isScalar(v.ty) ? `${x} < 0.0` : `any(lessThan(${x}, ${glslType(T('float', v.ty.c))}(0.0)))`;
        return { code: `if (${test}) discard`, ty: T('void') };
      }
      case 'sincos': {
        const v = this.cast(a[0], T('float', a[0].ty.c));
        return { code: `${a[1].code} = sin(${v}), ${a[2].code} = cos(${v})`, ty: T('void') };
      }
      case 'tex2D': case 'tex2Dlod': case 'tex2Dproj': case 'tex2Dbias': {
        const s = a[0];
        if (s.ty.base !== 'sampler') throw new Error(`${name}: argumen pertama bukan sampler`);
        const uv = this.cast(a[1], T('float', name === 'tex2D' ? 2 : 4));
        const fn = name === 'tex2D' ? 'fx_tex2D' : 'fx_' + name;
        if (name === 'tex2D' && a.length === 4) return { code: `fx_tex2Dgrad(${s.code}, ${s.code}_flip, ${uv}, ${this.cast(a[2], T('float', 2))}, ${this.cast(a[3], T('float', 2))})`, ty: T('float', 4) };
        if (name === 'tex2Dbias' && this.stage === 'vs') throw new Error('tex2Dbias dalam vertex shader');
        return { code: `${fn}(${s.code}, ${s.code}_flip, ${uv})`, ty: T('float', 4) };
      }
    }
    throw new Error(`fungsi belum disokong: ${name}()`);
  }

  private userCall(name: string, list: Func[], argsE: Expr[]): Val {
    const args = argsE.map(x => this.expr(x));
    const fits = list.filter(f => f.params.length === args.length);
    if (!fits.length) throw new Error(`tiada ${name}() dengan ${args.length} argumen`);
    const score = (f: Func) => f.params.reduce((n, p, i) => { const t = this.tr.type(p.type); return n + Math.abs(t.c - args[i].ty.c) * 2 + (t.base === args[i].ty.base ? 0 : 1); }, 0);
    const f = fits.sort((x, y) => score(x) - score(y))[0];
    const glName = safe(name) + (list.length > 1 ? '_o' + list.indexOf(f) : '');
    this.func(f, glName);
    const code: string[] = [];
    f.params.forEach((p, i) => {
      const t = this.tr.type(p.type);
      if (t.base === 'sampler') code.push(args[i].code, args[i].code + '_flip');
      else if (p.quals.includes('out') || p.quals.includes('inout')) code.push(args[i].code);
      else code.push(this.cast(args[i], t));
    });
    return { code: `${glName}(${code.join(', ')})`, ty: this.tr.type(f.ret) };
  }

  private func(f: Func, glName: string) {
    if (this.done.has('f:' + glName)) return;
    if (this.building.has(glName)) throw new Error(`rekursi tak disokong: ${f.name}`);
    this.building.add(glName);
    const savedScopes = this.scopes, savedRet = this.retTy;
    this.scopes = [new Map()];
    this.retTy = this.typeOf(f.ret);
    const params: string[] = [];
    for (const p of f.params) {
      const ty = this.typeOf(p.type), n = safe(p.name);
      this.scopes[0].set(p.name, { ty, code: n });
      if (ty.base === 'sampler') params.push(`sampler2D ${n}`, `bool ${n}_flip`);
      else params.push(`${p.quals.includes('inout') ? 'inout ' : p.quals.includes('out') ? 'out ' : ''}${glslType(ty)} ${n}`);
    }
    const body = this.stmt(f.body, '');
    this.decls.push(`${glslType(this.retTy)} ${glName}(${params.join(', ')}) ${body.startsWith('{') ? body : `{ ${body} }`}`);
    this.scopes = savedScopes; this.retTy = savedRet;
    this.building.delete(glName);
    this.done.add('f:' + glName);
  }

  private stmt(s: Stmt, ind: string): string {
    const in2 = ind + '  ';
    switch (s.k) {
      case 'block': {
        this.scopes.push(new Map());
        const body = s.body.map(x => in2 + this.stmt(x, in2)).join('\n');
        this.scopes.pop();
        return `{\n${body}\n${ind}}`;
      }
      case 'var': {
        const ty = this.typeOf(s.d.type);
        return s.d.decls.map(d => {
          if (d.array) {
            const n = this.expr(d.array).code, items = d.init?.k === 'list' ? d.init.items.map(i => this.cast(this.expr(i), ty)) : null;
            this.scopes[this.scopes.length - 1].set(d.name, { ty, code: safe(d.name) });
            return `${glslType(ty)} ${safe(d.name)}[${n}]${items ? ` = ${glslType(ty)}[${n}](${items.join(', ')})` : ''};`;
          }
          const init = d.init ? this.initValue(d.init, ty) : null;       // nilai dikira SEBELUM nama baru wujud
          this.scopes[this.scopes.length - 1].set(d.name, { ty, code: safe(d.name) });
          return `${glslType(ty)} ${safe(d.name)}${init === null ? '' : ' = ' + init};`;
        }).join(' ');
      }
      case 'expr': return this.expr(s.e).code + ';';
      case 'if': return `if (${this.cond(s.c)}) ${this.stmt(s.a, ind)}${s.b ? ` else ${this.stmt(s.b, ind)}` : ''}`;
      case 'for': {
        this.scopes.push(new Map());
        const init = s.init ? this.stmt(s.init, ind) : ';';
        const c = s.c ? this.cond(s.c) : '', st = s.step ? this.expr(s.step).code : '';
        const out = `for (${init} ${c}; ${st}) ${this.stmt(s.body, ind)}`;
        this.scopes.pop();
        return out;
      }
      case 'while': return `while (${this.cond(s.c)}) ${this.stmt(s.body, ind)}`;
      case 'do': return `do ${this.stmt(s.body, ind)} while (${this.cond(s.c)});`;
      case 'return': return s.e ? `return ${this.cast(this.expr(s.e), this.retTy)};` : 'return;';
      case 'jump': return s.v + ';';
      case 'empty': return ';';
    }
  }

  // ---------- entry point ----------
  build(fnName: string, argsE: Expr[]): string {
    const fn = this.tr.getFuncs(fnName)?.[0];
    if (!fn) throw new Error(`fungsi shader tak jumpa: ${fnName}`);
    const main: string[] = [];
    let argi = 0;
    const callArgs: string[] = [];

    for (const p of fn.params) {
      const ty = this.typeOf(p.type);
      // Parameter 'uniform' diisi oleh argumen dalam "compile vs_2_0 Fn(true, false)".
      if (p.quals.includes('uniform')) {
        const e = argsE[argi++];
        if (!e) throw new Error(`${fnName}: argumen uniform '${p.name}' tiada`);
        const v = this.expr(e);
        if (ty.base === 'sampler') callArgs.push(v.code, v.code + '_flip'); else callArgs.push(this.cast(v, ty));
        continue;
      }
      if (ty.base === 'struct') {
        const s = this.tr.getStruct(p.type)!;
        const n = safe(p.name) + '_in';
        main.push(`${ty.name} ${n} = ${this.zero(ty)};`);
        for (const f of s.fields) main.push(`${n}.${safe(f.name)} = ${this.input(f.semantic, this.tr.type(f.type))};`);
        callArgs.push(n);
      } else callArgs.push(this.input(p.semantic, ty));
    }

    const ret = this.typeOf(fn.ret);
    this.func(fn, safe(fnName) + ((this.tr.getFuncs(fnName)!.length > 1) ? '_o0' : ''));
    const call = `${safe(fnName)}${(this.tr.getFuncs(fnName)!.length > 1) ? '_o0' : ''}(${callArgs.join(', ')})`;
    if (ret.base === 'struct') {
      main.push(`${ret.name} fx_r = ${call};`);
      for (const f of this.tr.getStruct(fn.ret)!.fields) this.output(f.semantic, { code: `fx_r.${safe(f.name)}`, ty: this.tr.type(f.type) }, main);
    } else this.output(fn.semantic, { code: call, ty: ret }, main);
    return this.assemble(main);
  }

  private input(semantic: string | undefined, ty: Ty): string {
    const s = (semantic ?? '').toUpperCase().replace(/^(\D+)$/, '$10');
    if (this.stage === 'vs') {
      const src: Record<string, Val> = {
        POSITION0: { code: 'vec4(fx_pos, 1.0)', ty: T('float', 4) }, SV_POSITION0: { code: 'vec4(fx_pos, 1.0)', ty: T('float', 4) },
        NORMAL0: { code: 'vec4(fx_nrm, 0.0)', ty: T('float', 4) },
        TEXCOORD0: { code: 'vec4(fx_uv, 0.0, 0.0)', ty: T('float', 4) },
        TEXCOORD1: { code: 'vec4(fx_uv1, 0.0, 0.0)', ty: T('float', 4) },
      };
      if (src[s]) return this.cast(src[s], ty);
      this.tr.warnings.add(`input vertex ${s || '(tiada semantic)'} tiada dalam three.js; diisi sifar`);
      return this.zero(ty);
    }
    if (s === 'VPOS0') return this.cast({ code: 'vec2(gl_FragCoord.x, fx_vpos_h - gl_FragCoord.y)', ty: T('float', 2) }, ty);
    const key = s === 'SV_POSITION0' ? 'POSITION0' : s;
    const v = this.varyings.get(key);
    if (!v) return this.zero(ty);                    // vertex shader tak hantar -> sifar
    this.decls.push(`varying ${glslType(v)} v_${key};`);
    return this.cast({ code: 'v_' + key, ty: v }, ty);
  }

  private output(semantic: string | undefined, v: Val, main: string[]) {
    const s = (semantic ?? '').toUpperCase().replace(/^SV_TARGET/, 'COLOR').replace(/^(\D+)$/, '$10');
    if (this.stage === 'vs') {
      if (s === 'POSITION0' || s === 'SV_POSITION0') { main.push(`gl_Position = ${this.cast(v, T('float', 4))};`); return; }
      if (!/^(TEXCOORD|COLOR)\d$/.test(s)) { this.tr.warnings.add(`output vertex ${s} diabaikan`); return; }
      this.varyings.set(s, v.ty);
      this.decls.push(`varying ${glslType(v.ty)} v_${s};`);
      // vs_2_0 potong COLOR ke 0..1 dengan sendiri. GLSL tidak, jadi kita buat.
      main.push(`v_${s} = ${s.startsWith('COLOR') ? `clamp(${v.code}, 0.0, 1.0)` : v.code};`);
    } else if (s === 'COLOR0') main.push(`fx_out = ${this.cast(v, T('float', 4))};`);
    else if (s === 'DEPTH0') main.push(`gl_FragDepth = ${this.cast(v, F)};`);
    else this.tr.warnings.add(`output pixel ${s} belum disokong (MRT)`);
  }

  private assemble(main: string[]): string {
    const decls = [...new Set(this.decls)].join('\n');
    const lib = buildLib(decls + main.join('\n'));
    const head = this.stage === 'vs'
      // KENAPA chunk three.js? Model MMD digerakkan oleh tulang (skinning) dan morph.
      // Kalau shader .fx guna 'position' mentah, model akan kaku dalam T-pose.
      ? ['#include <common>', '#include <morphtarget_pars_vertex>', '#include <skinning_pars_vertex>', 'attribute vec2 fxAddUv1;', 'vec3 fx_pos; vec3 fx_nrm; vec2 fx_uv; vec2 fx_uv1;']
      : ['layout(location = 0) out highp vec4 fx_out;', 'uniform float fx_vpos_h;'];
    const pre = this.stage === 'vs'
      ? ['#include <morphinstance_vertex>', '#include <skinbase_vertex>', '#include <begin_vertex>', '#include <beginnormal_vertex>',
        '#include <morphnormal_vertex>', '#include <skinnormal_vertex>', '#include <morphtarget_vertex>', '#include <skinning_vertex>',
        'fx_pos = transformed; fx_nrm = objectNormal; fx_uv = uv; fx_uv1 = fxAddUv1;']
      : [];
    return [...head, lib, decls, 'void fx_init() {', ...this.init.map(x => '  ' + x), '}', 'void main() {',
      ...pre, '  fx_init();', ...main.map(x => '  ' + x), '}'].join('\n');
  }
}

/** Fungsi bantuan; hanya yang dipakai dimasukkan. */
function buildLib(code: string): string {
  const out: string[] = [];
  if (code.includes('fx_fmod')) for (const t of ['float', 'vec2', 'vec3', 'vec4'])   // fmod HLSL ikut tanda x (bukan macam mod GLSL)
    out.push(`${t} fx_fmod(${t} x, ${t} y) { return x - y * trunc(x / y); }`);
  // D3D: V=0 di ATAS. Render target WebGL dan texture flipY: V=0 di BAWAH. 'flip' diisi oleh runtime.
  if (code.includes('fx_tex2D')) out.push(
    'vec2 fx_uvf(vec2 uv, bool f) { return f ? vec2(uv.x, 1.0 - uv.y) : uv; }',
    'vec4 fx_tex2D(sampler2D s, bool f, vec2 uv) { return texture(s, fx_uvf(uv, f)); }',
    'vec4 fx_tex2Dlod(sampler2D s, bool f, vec4 uv) { return textureLod(s, fx_uvf(uv.xy, f), uv.w); }',
    'vec4 fx_tex2Dproj(sampler2D s, bool f, vec4 uv) { return texture(s, fx_uvf(uv.xy / uv.w, f)); }',
    'vec4 fx_tex2Dgrad(sampler2D s, bool f, vec2 uv, vec2 dx, vec2 dy) { return textureGrad(s, fx_uvf(uv, f), dx, f ? -dy : dy); }');
  if (code.includes('fx_tex2Dbias')) out.push('vec4 fx_tex2Dbias(sampler2D s, bool f, vec4 uv) { return texture(s, fx_uvf(uv.xy, f), uv.w); }');
  return out.join('\n');
}

export function constEval(e: Expr, lookup: (n: string) => Value | undefined): Value | undefined {
  const nums = (v: Value | undefined) => (v === undefined ? undefined : Array.isArray(v) ? v : [Number(v)]);
  switch (e.k) {
    case 'num': return /^0x/i.test(e.v) ? parseInt(e.v, 16) : parseFloat(e.v);
    case 'id': return e.v === 'true' ? true : e.v === 'false' ? false : lookup(e.v);
    case 'un': { const v = constEval(e.a, lookup); return v === undefined ? undefined : e.op === '-' ? (Array.isArray(v) ? v.map(x => -x) : -v) : e.op === '+' ? v : undefined; }
    case 'bin': {
      const a = constEval(e.a, lookup), b = constEval(e.b, lookup);
      if (typeof a !== 'number' || typeof b !== 'number') return undefined;
      return e.op === '+' ? a + b : e.op === '-' ? a - b : e.op === '*' ? a * b : e.op === '/' ? a / b : undefined;
    }
    case 'call': case 'list': {
      const items = (e.k === 'call' ? e.args : e.items).map(x => nums(constEval(x, lookup)));
      if (items.some(x => x === undefined)) return undefined;
      const flat = (items as number[][]).flat();
      const n = e.k === 'call' ? +(/\d$/.exec(e.name)?.[0] ?? 1) : flat.length;
      return n > 1 && flat.length === 1 ? Array(n).fill(flat[0]) : flat.length === 1 ? flat[0] : flat;
    }
    case 'cast': return constEval(e.a, lookup);
    default: return undefined;
  }
}
