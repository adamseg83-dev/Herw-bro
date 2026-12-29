// SPDX-License-Identifier: MIT
export interface Tok { t: 'id' | 'num' | 'str' | 'p'; v: string; line: number; file: string; sp?: boolean }

const PUNCT = ['<<=', '>>=', '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '<<', '>>', '::', '##',
  '{', '}', '(', ')', '[', ']', '<', '>', '=', '+', '-', '*', '/', '%', '!', '&', '|', '^', '~', '?', ':', ';', ',', '.', '#'];

/** Buang komen tapi KEKALKAN nombor baris, supaya mesej ralat tunjuk baris yang betul. */
export function stripComments(src: string): string {
  let out = '', i = 0;
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '"') {                      // jangan anggap // dalam string sebagai komen
      let j = i + 1;
      while (j < src.length && src[j] !== '"' && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      out += src.slice(i, j + 1); i = j + 1;
    } else if (c === '/' && d === '/') {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (c === '/' && d === '*') {
      const end = src.indexOf('*/', i + 2), stop = end < 0 ? src.length : end + 2;
      out += ' ' + src.slice(i, stop).replace(/[^\n]/g, ''); i = stop;
    } else { out += c; i++; }
  }
  return out;
}

export function lex(text: string, line: number, file: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0, sp = false;
  const re = {
    id: /[A-Za-z_\u0080-\uffff][A-Za-z0-9_\u0080-\uffff]*/y,
    num: /(0[xX][0-9a-fA-F]+|(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?[fFhHuUlL]?)/y,
    str: /"(\\.|[^"\\])*"/y,
  };
  while (i < text.length) {
    if (/\s/.test(text[i])) { i++; sp = true; continue; }
    let m: RegExpExecArray | null = null, t: Tok['t'] = 'p';
    for (const k of ['str', 'num', 'id'] as const) {
      re[k].lastIndex = i;
      if ((m = re[k].exec(text))) { t = k; break; }
    }
    const v = m ? m[0] : PUNCT.find(p => text.startsWith(p, i)) ?? text[i];
    toks.push({ t, v, line, file, sp });
    i += v.length; sp = false;
  }
  return toks;
}
