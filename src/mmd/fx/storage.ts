// SPDX-License-Identifier: MIT
// "Pasang kekal" = simpan bytes .mmdfx dalam IndexedDB.
// KENAPA bukan localStorage? Had dia kira-kira 5 MB dan hanya string; texture tak muat.
export interface Installed { id: string; name: string; bytes: Uint8Array; params: Record<string, unknown>; installedAt: number }

const DB = 'mmdfx', STORE = 'effects';

function open(): Promise<IDBDatabase> {
  return new Promise((ok, bad) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => bad(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((ok, bad) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    // Tunggu 'complete', bukan 'success' request: barulah data betul-betul tersimpan.
    tx.oncomplete = () => { db.close(); ok(req.result); };
    tx.onerror = tx.onabort = () => { db.close(); bad(tx.error); };
  });
}

export async function install(name: string, bytes: Uint8Array, params: Record<string, unknown> = {}): Promise<string> {
  // Minta browser jangan buang data bila storage penuh (boleh ditolak; tak apa).
  await navigator.storage?.persist?.().catch(() => false);
  const id = `${name}-${Date.now().toString(36)}`;
  await run('readwrite', s => s.put({ id, name, bytes, params, installedAt: Date.now() } satisfies Installed));
  return id;
}
export const listInstalled = () => run<Installed[]>('readonly', s => s.getAll());
export const getInstalled = (id: string) => run<Installed | undefined>('readonly', s => s.get(id));
export const uninstall = (id: string) => run('readwrite', s => s.delete(id));
export async function saveParams(id: string, params: Record<string, unknown>) {
  const x = await getInstalled(id);
  if (x) await run('readwrite', s => s.put({ ...x, params }));
}
