// SPDX-License-Identifier: MIT
// Bentuk data hasil convert. Semuanya data biasa (boleh jadi JSON).
// KENAPA data, bukan kod JavaScript? Sebab hasil ini disimpan dan di-import semula.
// Kalau simpan kod JS lalu di-eval, fail .mmdfx orang lain boleh jalankan apa saja dalam app.

export type Value = number | boolean | number[];

export interface UniformInfo {
  name: string;                 // nama dalam GLSL
  source: string;               // nama asal dalam .fx
  type: string;                 // float, vec3, mat4, sampler2D ...
  kind: 'builtin' | 'param' | 'control' | 'texture' | 'flip';
  semantic?: string;            // cth: WORLD, DIFFUSE
  object?: string;              // annotation Object: "Camera" | "Light" | "Geometry"
  control?: { name: string; item?: string };
  texture?: { ref: string; semantic?: string; resource?: string; offscreen?: boolean; state: Record<string, string> };
}

export interface ParamInfo {
  name: string; label: string; type: string; def: Value;
  widget: 'slider' | 'color' | 'checkbox' | 'vector';
  min?: number; max?: number;
}

export interface PassInfo {
  name: string; vertex: string; fragment: string;
  uniforms: UniformInfo[];
  states: Record<string, string>;
  drawBuffer: boolean;          // Script "Draw=Buffer"
}

export interface TechniqueInfo {
  name: string; mmdPass: string;
  useTexture?: boolean; useSphereMap?: boolean; useToon?: boolean; subset?: string;
  passes: PassInfo[];           // [] = sengaja TAK lukis apa-apa (bukan ralat!)
}

export interface OffscreenInfo {
  name: string; clearColor: number[]; ratio: number[]; format: string;
  defaultEffect: [string, string][];   // [corak nama objek, fail effect | "hide" | "none"]
}

export interface EffectInfo {
  file: string; techniques: TechniqueInfo[]; offscreen: OffscreenInfo[];
  params: ParamInfo[]; errors: string[]; warnings: string[];
}

export interface Switch { name: string; value: string }

export interface Converted {
  format: 'mmdfx'; version: 1; name: string; main: string[];
  effects: Record<string, EffectInfo>;
  switches: Record<string, Switch[]>;   // #define bernombor yang boleh ditukar (perlu convert semula)
  overrides: Record<string, string>;
}
