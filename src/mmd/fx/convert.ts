// SPDX-License-Identifier: MIT
// Pintu masuk: satu set fail (dari .zip) -> data hasil convert.
import { preprocess, resolvePath } from './preprocessor';
import { parse, Program, Expr } from './parser';
import { Translator, constEval, safe } from './translator';
import type { Converted, EffectInfo, ParamInfo, Value, OffscreenInfo } from './types';

const str = (e?: Expr) => (e?.k === 'str' ? e.v : undefined);
const num = (e?: Expr): number | undefined => { const v = e && constEval(e, () => undefined); return typeof v === 'number' ? v : undefined; };
const bool = (e?: Expr): boolean | undefined => { const v = e && constEval(e, () => undefined); return v === undefined ? undefined : !!v; };

/** Parameter = global biasa yang ada nilai asal (bukan static, tiada semantic). */
function params(prog: Program): ParamInfo[] {
  const known = new Map<string, Value>();
  const out: ParamInfo[] = [];
  for (const g of prog.globals) for (const d of g.decls) {
    if (!d.init) continue;
    const v = constEval(d.init, n => known.get(n));
    if (v === undefined) continue;
    known.set(d.name, v);
    if (g.quals.includes('static') || g.quals.includes('const') || d.semantic || d.array) continue;
    const m = /^(float|half|int|bool)([1-4])?$/.exec(g.type);
    if (!m) continue;
    const size = m[2] ? +m[2] : 1;
    const def = size > 1 ? (Array.isArray(v) ? v.slice(0, size) : Array(size).fill(Number(v))) : m[1] === 'bool' ? !!v : (Array.isArray(v) ? v[0] : Number(v));
    out.push({
      name: safe(d.name), label: str(d.annot.uiname) ?? d.name, type: g.type, def,
      widget: str(d.annot.uiwidget)?.toLowerCase() === 'color' ? 'color' : m[1] === 'bool' ? 'checkbox' : size > 1 ? 'vector' : 'slider',
      min: num(d.annot.uimin), max: num(d.annot.uimax),
    });
  }
  return out;
}

function offscreen(prog: Program): OffscreenInfo[] {
  const out: OffscreenInfo[] = [];
  for (const g of prog.globals) for (const d of g.decls) {
    if (d.semantic?.toUpperCase() !== 'OFFSCREENRENDERTARGET') continue;
    const vec = (e: Expr | undefined, def: number[]) => { const v = e && constEval(e, () => undefined); return Array.isArray(v) ? v : def; };
    const pairs = (str(d.annot.defaulteffect) ?? '').split(';').map(s => s.split('=').map(x => x.trim()))
      .filter(x => x.length === 2 && x[0]) as [string, string][];
    out.push({ name: d.name, clearColor: vec(d.annot.clearcolor, [0, 0, 0, 0]), ratio: vec(d.annot.viewportratio, [1, 1]), format: str(d.annot.format) ?? 'A8R8G8B8', defaultEffect: pairs });
  }
  return out;
}

export function convertEffect(files: Map<string, Uint8Array>, path: string, overrides: Record<string, string> = {}) {
  const info: EffectInfo = { file: path, techniques: [], offscreen: [], params: [], errors: [], warnings: [] };
  let switches: { name: string; value: string }[] = [];
  try {
    const pre = preprocess(files, path, overrides);
    switches = pre.switches;
    const prog = parse(pre.tokens);
    info.offscreen = offscreen(prog);
    info.params = params(prog);
    const tr = new Translator(prog);
    // Nama RT: yang diisytihar di sini + yang 'shared' dari effect lain.
    const rts = new Set(prog.globals.flatMap(g => g.decls.filter(d => d.semantic?.toUpperCase() === 'OFFSCREENRENDERTARGET').map(d => d.name)));
    for (const g of prog.globals) for (const d of g.decls) {
      const s = d.semantic?.toUpperCase();
      if (s === 'STANDARDSGLOBAL') info.errors.push('Post effect (STANDARDSGLOBAL / Script) belum disokong');
      if (s === 'RENDERCOLORTARGET') info.errors.push(`RENDERCOLORTARGET (${d.name}) belum disokong`);
    }
    for (const t of prog.techniques) {
      try {
        info.techniques.push({
          name: t.name, mmdPass: str(t.annot.mmdpass) ?? 'object',
          useTexture: bool(t.annot.usetexture), useSphereMap: bool(t.annot.usespheremap), useToon: bool(t.annot.usetoon), subset: str(t.annot.subset),
          passes: t.passes.map(p => tr.pass(p, rts)),
        });
      } catch (e) {
        // JANGAN senyapkan ralat. Pengguna mesti tahu technique mana yang gagal.
        info.errors.push(`technique ${t.name || '(tiada nama)'}: ${(e as Error).message}`);
      }
    }
    info.warnings.push(...tr.warnings);
    if (!prog.techniques.length) info.errors.push('tiada technique dalam fail ini');
  } catch (e) {
    info.errors.push((e as Error).message);
  }
  return { info, switches };
}

/** Convert semua .fx, dan ikut rujukan DefaultEffect ke .fxsub. */
export function convertPackage(files: Map<string, Uint8Array>, name: string, overrides: Record<string, string> = {}): Converted {
  const out: Converted = { format: 'mmdfx', version: 1, name, main: [], effects: {}, switches: {}, overrides };
  const queue = [...files.keys()].filter(k => /\.fx$/i.test(k)).sort();
  out.main = [...queue];
  if (!queue.length) throw new Error('Tiada fail .fx dalam zip ini');
  while (queue.length) {
    const path = queue.shift()!;
    if (out.effects[path]) continue;
    const { info, switches } = convertEffect(files, path, overrides);
    out.effects[path] = info;
    if (switches.length && /\.fx$/i.test(path)) out.switches[path] = switches;
    for (const rt of info.offscreen) for (const [, target] of rt.defaultEffect) {
      if (/^(hide|none)$/i.test(target)) continue;
      const found = resolvePath(files, path, target);
      if (found) queue.push(found); else info.errors.push(`${rt.name}: fail effect tak jumpa: ${target}`);
    }
  }
  return out;
}

export function report(c: Converted): string {
  const lines: string[] = [];
  for (const [file, e] of Object.entries(c.effects)) {
    const passes = e.techniques.reduce((n, t) => n + t.passes.length, 0);
    lines.push(`${e.errors.length ? (passes ? 'SEPARA' : 'GAGAL') : 'OK'}  ${file}: ${e.techniques.length} technique, ${passes} pass`);
    for (const x of new Set(e.errors)) lines.push('    ralat: ' + x);
    for (const x of new Set(e.warnings)) lines.push('    amaran: ' + x);
  }
  return lines.join('\n');
}
