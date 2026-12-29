// SPDX-License-Identifier: MIT
// Format .mmdfx = .zip biasa:  manifest.json (hasil convert)  +  files/ (fail asal & texture)
// KENAPA simpan fail asal juga? Sebab suis #define perlu convert semula, dan bila converter
// ditambah baik, pakej lama boleh di-convert lagi tanpa cari .zip asal.
import JSZip from 'jszip';
import { convertPackage } from './convert';
import type { Converted } from './types';

export interface Pack { manifest: Converted; files: Map<string, Uint8Array> }

export async function readZip(data: ArrayBuffer | Uint8Array | Blob): Promise<Map<string, Uint8Array>> {
  const zip = await JSZip.loadAsync(data);
  const files = new Map<string, Uint8Array>();
  let total = 0;
  for (const [name, f] of Object.entries(zip.files)) {
    if (f.dir) continue;
    const bytes = await f.async('uint8array');
    total += bytes.length;
    if (total > 200 * 1024 * 1024) throw new Error('zip terlalu besar (lebih 200 MB bila dibuka)');
    files.set(name, bytes);
  }
  return files;
}

export async function importEffectZip(data: ArrayBuffer | Uint8Array | Blob, name: string, overrides: Record<string, string> = {}): Promise<Pack> {
  const files = await readZip(data);
  return { files, manifest: convertPackage(files, name, overrides) };
}

export async function exportPack(pack: Pack): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file('manifest.json', JSON.stringify(pack.manifest));
  for (const [name, bytes] of pack.files) zip.file('files/' + name, bytes);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function importPack(data: ArrayBuffer | Uint8Array | Blob): Promise<Pack> {
  const all = await readZip(data);
  const raw = all.get('manifest.json');
  if (!raw) throw new Error('bukan fail .mmdfx (tiada manifest.json)');
  const old = JSON.parse(new TextDecoder().decode(raw)) as Converted;
  if (old.format !== 'mmdfx' || old.version !== 1) throw new Error('versi .mmdfx tak disokong');
  const files = new Map([...all].filter(([k]) => k.startsWith('files/')).map(([k, v]) => [k.slice(6), v]));
  // KENAPA convert semula dan tak percaya shader dalam manifest? Fail .mmdfx boleh datang dari
  // orang lain; convert semula memastikan shader dihasilkan oleh converter kita sendiri.
  return { files, manifest: convertPackage(files, old.name, old.overrides) };
}
