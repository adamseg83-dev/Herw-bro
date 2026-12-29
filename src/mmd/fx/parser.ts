// SPDX-License-Identifier: MIT
// Parser recursive-descent untuk format effect DirectX 9 (HLSL + technique/pass).
// KENAPA bukan regex / find-and-replace? GLSL tak benarkan tukar jenis secara automatik
// (float4 -> float3, int -> float). Untuk tahu bila nak tukar, kita mesti tahu JENIS setiap ungkapan.
import { Tok } from './lexer';

export type Expr =
  | { k: 'num'; v: string }
  | { k: 'str'; v: string }
  | { k: 'id'; v: string }
  | { k: 'bin'; op: string; a: Expr; b: Expr }
  | { k: 'un'; op: string; a: Expr; post?: boolean }
  | { k: 'assign'; op: string; a: Expr; b: Expr }
  | { k: 'cond'; c: Expr; a: Expr; b: Expr }
  | { k: 'comma'; a: Expr; b: Expr }
  | { k: 'call'; name: string; args: Expr[] }
  | { k: 'cast'; type: string; a: Expr }
  | { k: 'member'; a: Expr; name: string }
  | { k: 'index'; a: Expr; i: Expr }
  | { k: 'list'; items: Expr[] };

export interface Declarator { name: string; array?: Expr; semantic?: string; annot: Record<string, Expr>; init?: Expr; state?: Record<string, string> }
export interface VarDecl { type: string; quals: string[]; decls: Declarator[] }
export type Stmt =
  | { k: 'block'; body: Stmt[] }
  | { k: 'var'; d: VarDecl }
  | { k: 'expr'; e: Expr }
  | { k: 'if'; c: Expr; a: Stmt; b?: Stmt }
  | { k: 'for'; init?: Stmt; c?: Expr; step?: Expr; body: Stmt }
  | { k: 'while'; c: Expr; body: Stmt }
  | { k: 'do'; c: Expr; body: Stmt }
  | { k: 'return'; e?: Expr }
  | { k: 'jump'; v: string }
  | { k: 'empty' };

export interface Param { type: string; name: string; semantic?: string; quals: string[] }
export interface Func { name: string; ret: string; semantic?: string; params: Param[]; body: Stmt }
export interface Struct { name: string; fields: { type: string; name: string; semantic?: string }[] }
export interface Pass { name: string; annot: Record<string, Expr>; states: Record<string, string>; vs?: { fn: string; args: Expr[] }; ps?: { fn: string; args: Expr[] } }
export interface Technique { name: string; annot: Record<string, Expr>; passes: Pass[] }
export interface Program { globals: VarDecl[]; funcs: Func[]; structs: Struct[]; techniques: Technique[] }

const QUALS = new Set(['static', 'const', 'uniform', 'shared', 'extern', 'volatile', 'inline', 'row_major', 'column_major', 'in', 'out', 'inout', 'linear', 'centroid', 'nointerpolation']);
export const TYPE_RE = /^(void|(float|half|double|int|uint|dword|bool)([1-4](x[1-4])?)?|matrix|vector|texture(1D|2D|3D|CUBE)?|Texture2D|sampler(1D|2D|3D|CUBE|_state)?|string)$/;
const PREC: Record<string, number> = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };

export function parse(tokens: Tok[]): Program {
  let p = 0;
  const prog: Program = { globals: [], funcs: [], structs: [], techniques: [] };
  const structNames = new Set<string>();
  const peek = (o = 0) => tokens[p + o]?.v;
  const fail = (msg: string): never => {
    const t = tokens[Math.min(p, tokens.length - 1)];
    throw new Error(`${t?.file}:${t?.line} ${msg} (jumpa '${t?.v}')`);
  };
  const next = () => tokens[p++] ?? fail('fail tamat awal');
  const eat = (v: string) => (peek() === v ? (p++, true) : false);
  const need = (v: string) => { if (!eat(v)) fail(`perlukan '${v}'`); };
  const isType = (v: string | undefined) => !!v && (TYPE_RE.test(v) || structNames.has(v));

  const primary = (): Expr => {
    const t = next();
    if (t.t === 'num') return { k: 'num', v: t.v };
    if (t.t === 'str') {                                   // "abc" "def" -> satu string
      let s = t.v.slice(1, -1);
      while (tokens[p]?.t === 'str') s += next().v.slice(1, -1);
      return { k: 'str', v: s };
    }
    if (t.v === '(') {
      if (isType(peek()) && peek(1) === ')') { const type = next().v; p++; return { k: 'cast', type, a: unary() }; }
      const e = expr(); need(')'); return e;
    }
    if (t.v === '{') {
      const items: Expr[] = [];
      while (!eat('}')) { items.push(assign()); eat(','); }
      return { k: 'list', items };
    }
    if (t.t === 'id') {
      if (eat('(')) {
        const args: Expr[] = [];
        while (!eat(')')) { args.push(assign()); eat(','); }
        return { k: 'call', name: t.v, args };
      }
      return { k: 'id', v: t.v };
    }
    p--; return fail('ungkapan tak sah');
  };
  const postfix = (): Expr => {
    let e = primary();
    for (;;) {
      if (eat('.')) e = { k: 'member', a: e, name: next().v };
      else if (eat('[')) { const i = expr(); need(']'); e = { k: 'index', a: e, i }; }
      else if (peek() === '++' || peek() === '--') e = { k: 'un', op: next().v, a: e, post: true };
      else return e;
    }
  };
  const unary = (): Expr => {
    const v = peek();
    if (v === '-' || v === '+' || v === '!' || v === '~' || v === '++' || v === '--') { p++; return { k: 'un', op: v, a: unary() }; }
    return postfix();
  };
  // noGt: dalam annotation <...>, '>' ialah penutup, bukan "lebih besar".
  const binary = (min: number, noGt = false): Expr => {
    let a = unary();
    for (;;) {
      const op = peek()!;
      const pr = PREC[op];
      if (pr === undefined || pr < min || (noGt && (op === '>' || op === '>>'))) return a;
      p++;
      a = { k: 'bin', op, a, b: binary(pr + 1, noGt) };
    }
  };
  const assign = (): Expr => {
    const a = binary(1);
    if (eat('?')) { const x = assign(); need(':'); return { k: 'cond', c: a, a: x, b: assign() }; }
    if (['=', '+=', '-=', '*=', '/=', '%='].includes(peek()!)) { const op = next().v; return { k: 'assign', op, a, b: assign() }; }
    return a;
  };
  const expr = (): Expr => { let e = assign(); while (eat(',')) e = { k: 'comma', a: e, b: assign() }; return e; };

  const annotations = (): Record<string, Expr> => {
    const a: Record<string, Expr> = {};
    if (!eat('<')) return a;
    while (!eat('>')) {
      if (isType(peek())) p++;
      const name = next().v.toLowerCase();                 // MME tak peduli huruf besar/kecil
      need('=');
      a[name] = binary(1, true);
      eat(';');
    }
    return a;
  };
  /** state = value; (dalam pass dan sampler_state) */
  const stateBlock = (into: Record<string, string>) => {
    const key = next().v.toLowerCase(); need('=');
    const vals: string[] = [];
    while (!eat(';')) { const t = next(); if (t.v !== '<' && t.v !== '>') vals.push(t.v); }
    into[key] = vals.join('');
  };

  const quals = () => { const q: string[] = []; while (QUALS.has(peek()!)) q.push(next().v); return q; };

  const declarators = (type: string, q: string[], first: string): VarDecl => {
    const decls: Declarator[] = [];
    let name = first;
    for (;;) {
      const d: Declarator = { name, annot: {} };
      if (eat('[')) { d.array = expr(); need(']'); }
      while (eat(':')) {
        const s = next().v;
        if (s === 'register') { need('('); d.semantic = 'register:' + next().v; need(')'); }
        else d.semantic = s;
      }
      d.annot = annotations();
      if (eat('=')) {
        if (eat('sampler_state')) {
          need('{'); d.state = {};
          while (!eat('}')) stateBlock(d.state);
        } else d.init = assign();
      } else if (peek() === '{' && type.startsWith('sampler')) {
        p++; d.state = {};
        while (!eat('}')) stateBlock(d.state);
      }
      decls.push(d);
      if (!eat(',')) break;
      name = next().v;
    }
    need(';');
    return { type, quals: q, decls };
  };

  const stmt = (): Stmt => {
    while (peek() === '[') { while (next().v !== ']'); }   // [unroll], [loop]
    if (eat(';')) return { k: 'empty' };
    if (eat('{')) { const body: Stmt[] = []; while (!eat('}')) body.push(stmt()); return { k: 'block', body }; }
    if (eat('if')) {
      need('('); const c = expr(); need(')'); const a = stmt();
      return { k: 'if', c, a, b: eat('else') ? stmt() : undefined };
    }
    if (eat('for')) {
      need('(');
      const init = stmt();
      const c = peek() === ';' ? undefined : expr(); need(';');
      const step = peek() === ')' ? undefined : expr(); need(')');
      return { k: 'for', init, c, step, body: stmt() };
    }
    if (eat('while')) { need('('); const c = expr(); need(')'); return { k: 'while', c, body: stmt() }; }
    if (eat('do')) { const body = stmt(); need('while'); need('('); const c = expr(); need(')'); need(';'); return { k: 'do', c, body }; }
    if (eat('return')) { if (eat(';')) return { k: 'return' }; const e = expr(); need(';'); return { k: 'return', e }; }
    if (peek() === 'break' || peek() === 'continue' || peek() === 'discard') { const v = next().v; need(';'); return { k: 'jump', v }; }
    const q = quals();
    if (isType(peek()) && tokens[p + 1]?.t === 'id') {
      const type = next().v;
      return { k: 'var', d: declarators(type, q, next().v) };
    }
    const e = expr(); need(';');
    return { k: 'expr', e };
  };

  const technique = () => {
    const name = peek() === '<' || peek() === '{' ? '' : next().v;
    const t: Technique = { name, annot: annotations(), passes: [] };
    need('{');
    while (!eat('}')) {
      need('pass');
      const pname = peek() === '<' || peek() === '{' ? '' : next().v;
      const pass: Pass = { name: pname, annot: annotations(), states: {} };
      need('{');
      while (!eat('}')) {
        const key = peek()!.toLowerCase();
        if ((key === 'vertexshader' || key === 'pixelshader') && peek(2) === 'compile') {
          p += 3; next();                                  // vs_2_0 / ps_3_0
          const fn = next().v; need('(');
          const args: Expr[] = [];
          while (!eat(')')) { args.push(assign()); eat(','); }
          need(';');
          pass[key === 'vertexshader' ? 'vs' : 'ps'] = { fn, args };
        } else stateBlock(pass.states);
      }
      t.passes.push(pass);
    }
    eat(';');
    prog.techniques.push(t);
  };

  while (p < tokens.length) {
    if (eat(';')) continue;
    if (eat('technique') || eat('technique10')) { technique(); continue; }
    if (eat('typedef')) fail('typedef belum disokong');
    if (eat('struct')) {
      const s: Struct = { name: next().v, fields: [] };
      need('{');
      while (!eat('}')) {
        quals();
        const type = next().v;
        do {
          const f = { type, name: next().v, semantic: undefined as string | undefined };
          if (peek() === '[') fail('array dalam struct belum disokong');
          if (eat(':')) f.semantic = next().v;
          s.fields.push(f);
        } while (eat(','));
        need(';');
      }
      need(';');
      structNames.add(s.name); prog.structs.push(s);
      continue;
    }
    const q = quals();
    if (!isType(peek())) fail('tak faham bahagian ini');
    const type = next().v;
    const name = next().v;
    if (eat('(')) {
      const params: Param[] = [];
      while (!eat(')')) {
        const pq = quals();
        const pt = next().v, pn = next().v;
        if (peek() === '[') fail('parameter array belum disokong');
        const semantic = eat(':') ? next().v : undefined;
        if (eat('=')) assign();
        params.push({ type: pt, name: pn, semantic, quals: pq });
        eat(',');
      }
      const semantic = eat(':') ? next().v : undefined;
      prog.funcs.push({ name, ret: type, semantic, params, body: stmt() });
    } else prog.globals.push(declarators(type, q, name));
  }
  return prog;
}
