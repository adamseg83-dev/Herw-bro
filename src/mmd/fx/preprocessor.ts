// SPDX-License-Identifier: MIT
// Preprocessor ala C: #include, #define (termasuk macro berparameter), #if/#ifdef/#elif/#else.
// KENAPA tulis sendiri? Effect MME guna macro untuk pilih laluan kod (cth MIKUMIKUMOVING),
// dan nama fail effect pun datang daripada macro (OFFSCREEN_FX_OBJECT).
import { lex, stripComments, Tok } from './lexer';

export interface Macro { params: string[] | null; body: Tok[] }
export interface PreResult { tokens: Tok[]; switches: { name: string; value: string }[] }

/** .fx Jepun selalunya Shift-JIS. Cuba UTF-8 dulu; kalau tak sah baru Shift-JIS. */
export function decodeText(bytes: Uint8Array): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { return new TextDecoder('shift_jis').decode(bytes); }
}

/** Cari fail ikut path relatif. Windows tak peduli huruf besar/kecil, jadi kita pun sama. */
export function resolvePath(files: Map<string, Uint8Array>, from: string, ref: string): string | null {
  const parts = from.split('/').slice(0, -1);
  for (const p of ref.replace(/\\/g, '/').split('/')) {
    if (p === '..') parts.pop(); else if (p && p !== '.') parts.push(p);
  }
  const want = parts.join('/').toLowerCase();
  for (const k of files.keys()) if (k.toLowerCase() === want) return k;
  return null;
}

export function preprocess(files: Map<string, Uint8Array>, main: string, overrides: Record<string, string> = {}): PreResult {
  const macros = new Map<string, Macro>();
  const out: Tok[] = [];
  const switches: PreResult['switches'] = [];
  const seen = new Set<string>();

  const expand = (toks: Tok[], active = new Set<string>()): Tok[] => {
    const res: Tok[] = [];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i], m = t.t === 'id' ? macros.get(t.v) : undefined;
      if (!m || active.has(t.v)) { res.push(t); continue; }
      let body = m.body;
      if (m.params) {
        if (toks[i + 1]?.v !== '(') { res.push(t); continue; }
        const args: Tok[][] = [[]];
        let depth = 0, j = i + 1;
        for (; j < toks.length; j++) {
          const v = toks[j].v;
          if (v === '(' && ++depth === 1) continue;
          if (v === ')' && --depth === 0) break;
          if (v === ',' && depth === 1) args.push([]); else args[args.length - 1].push(toks[j]);
        }
        const map = new Map(m.params.map((p, k) => [p, expand(args[k] ?? [], active)]));
        body = body.flatMap(b => map.get(b.v) ?? [b]);
        i = j;
      }
      const inner = new Set(active).add(t.v);
      res.push(...expand(body.map(b => ({ ...b, line: t.line, file: t.file })), inner));
    }
    return res;
  };

  // Nilai ungkapan #if. Nama yang tak didefine = 0 (sama macam C).
  const evalIf = (toks: Tok[]): boolean => {
    const pre: Tok[] = [];
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].v === 'defined') {
        const par = toks[i + 1]?.v === '(';
        const name = toks[i + (par ? 2 : 1)]?.v ?? '';
        pre.push({ ...toks[i], t: 'num', v: macros.has(name) ? '1' : '0' });
        i += par ? 3 : 1;
      } else pre.push(toks[i]);
    }
    const e = expand(pre);
    let p = 0;
    const prec: Record<string, number> = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '+': 8, '-': 8, '*': 9, '/': 9, '%': 9 };
    const unary = (): number => {
      const t = e[p++];
      if (!t) return 0;
      if (t.v === '!') return unary() ? 0 : 1;
      if (t.v === '-') return -unary();
      if (t.v === '(') { const v = bin(0); p++; return v; }
      return t.t === 'num' ? parseFloat(t.v) : 0;
    };
    const bin = (min: number): number => {
      let a = unary();
      while (e[p] && prec[e[p].v] !== undefined && prec[e[p].v] >= min) {
        const op = e[p++].v, b = bin(prec[op] + 1);
        a = Number(op === '||' ? !!(a || b) : op === '&&' ? !!(a && b) : op === '|' ? a | b : op === '^' ? a ^ b : op === '&' ? a & b :
          op === '==' ? a === b : op === '!=' ? a !== b : op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b :
          op === '>=' ? a >= b : op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? a / b : a % b);
      }
      return a;
    };
    return bin(0) !== 0;
  };

  const run = (path: string, depth: number) => {
    if (depth > 32) throw new Error(`#include terlalu dalam: ${path}`);
    const lines = stripComments(decodeText(files.get(path)!)).split(/\r\n|\r|\n|\u0085/);
    const stack: { live: boolean; done: boolean; parent: boolean }[] = [];
    const live = () => stack.length === 0 || stack[stack.length - 1].live;
    let pending: Tok[] = [];
    const flush = () => { if (pending.length) for (const t of expand(pending)) out.push(t); pending = []; };

    for (let n = 0; n < lines.length; n++) {
      let text = lines[n];
      const lineNo = n + 1;
      const dir = /^\s*#\s*(\w+)\s*(.*)$/.exec(text);
      if (!dir) { if (live()) pending.push(...lex(text, lineNo, path)); continue; }
      let rest = dir[2];
      while (rest.endsWith('\\') && n + 1 < lines.length) rest = rest.slice(0, -1) + ' ' + lines[++n];
      const word = dir[1], toks = lex(rest, lineNo, path);
      flush();
      if (word === 'if' || word === 'ifdef' || word === 'ifndef') {
        const parent = live();
        const c = parent && (word === 'if' ? evalIf(toks) : macros.has(toks[0]?.v) === (word === 'ifdef'));
        stack.push({ live: c, done: c, parent });
      } else if (word === 'elif' || word === 'else') {
        const s = stack[stack.length - 1];
        if (!s) throw new Error(`${path}:${lineNo} #${word} tanpa #if`);
        s.live = s.parent && !s.done && (word === 'else' || evalIf(toks));
        s.done ||= s.live;
      } else if (word === 'endif') stack.pop();
      else if (!live()) continue;
      else if (word === 'define') {
        const name = toks[0].v;
        let params: string[] | null = null, k = 1;
        // Macro berparameter HANYA kalau '(' rapat dengan nama.
        if (toks[1]?.v === '(' && !toks[1].sp) {
          params = [];
          for (k = 2; k < toks.length && toks[k].v !== ')'; k++) if (toks[k].v !== ',') params.push(toks[k].v);
          k++;
        }
        let body = toks.slice(k);
        // Suis pengguna: hanya #define bernombor di fail utama.
        if (depth === 0 && !params && body.length === 1 && body[0].t === 'num') {
          if (overrides[name] !== undefined) body = lex(overrides[name], lineNo, path);
          switches.push({ name, value: body[0].v });
        }
        macros.set(name, { params, body });
      } else if (word === 'undef') macros.delete(toks[0]?.v);
      else if (word === 'include') {
        const ref = rest.trim().replace(/^["<]|[">]$/g, '');
        const target = resolvePath(files, path, ref);
        if (!target) throw new Error(`${path}:${lineNo} fail #include tak jumpa: ${ref}`);
        if (!seen.has(target)) run(target, depth + 1);
      } else if (word === 'error') throw new Error(`${path}:${lineNo} #error ${rest}`);
      else if (word === 'pragma' && toks[0]?.v === 'once') seen.add(path);
    }
    flush();
  };
  run(main, 0);
  return { tokens: out, switches };
}
