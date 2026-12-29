import { CachedAssetEntry, SavedModelState } from '../types';

const DB_NAME = 'mmd_studio_offline_db';
const DB_VERSION = 3;
const STORE_NAME = 'assets';
const MODEL_SAVES_STORE = 'model_saves';
const USER_SETTINGS_STORE = 'user_settings';

export interface StoredAssetPayload {
  id: string;
  name: string;
  kind: 'model' | 'motion' | 'camera_motion' | 'audio' | 'stage' | 'stage_vmd' | 'texture_bundle';
  stageKind?: 'glb' | 'obj' | 'pmx' | 'x';
  mimeType: string;
  buffer?: ArrayBuffer;
  blob?: Blob;
  extraParts?: { name: string; kind: 'glb' | 'obj' | 'pmx' | 'x'; buffer: ArrayBuffer }[];
  textures?: { path: string; mimeType: string; buffer: ArrayBuffer }[];
  texturesRefId?: string;
  sizeBytes?: number;
  createdAt: number;
}

let cachedDbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (cachedDbPromise) return cachedDbPromise;
  cachedDbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(MODEL_SAVES_STORE)) {
        db.createObjectStore(MODEL_SAVES_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(USER_SETTINGS_STORE)) {
        db.createObjectStore(USER_SETTINGS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        try {
          db.close();
        } catch {
          // ignore
        }
        cachedDbPromise = null;
      };
      db.onclose = () => {
        cachedDbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      cachedDbPromise = null;
      reject(req.error);
    };
  });
  return cachedDbPromise;
}

function computePayloadSize(item: StoredAssetPayload): number {
  if (typeof item.sizeBytes === 'number' && Number.isFinite(item.sizeBytes)) {
    return item.sizeBytes;
  }
  return (
    (item.blob?.size || item.buffer?.byteLength || 0) +
    (item.extraParts?.reduce((acc, p) => acc + (p.buffer?.byteLength || 0), 0) || 0) +
    (item.textures?.reduce((acc, t) => acc + (t.buffer?.byteLength || 0), 0) || 0)
  );
}

export async function saveCachedAsset(payload: StoredAssetPayload): Promise<void> {
  try {
    const db = await openDb();
    const record: StoredAssetPayload = {
      ...payload,
      sizeBytes: computePayloadSize(payload),
    };
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } catch {
      // Fallback for WebViews that disallow structured-cloning File/Blob inside IndexedDB
      if (record.blob && !record.buffer) {
        const fallbackBuf = await record.blob.arrayBuffer();
        const fallbackRec: StoredAssetPayload = {
          id: record.id,
          name: record.name,
          kind: record.kind,
          mimeType: record.mimeType,
          buffer: fallbackBuf,
          sizeBytes: fallbackBuf.byteLength,
          createdAt: record.createdAt,
        };
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(fallbackRec);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        });
      }
    }
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export async function getCachedAsset(id: string): Promise<StoredAssetPayload | null> {
  try {
    const db = await openDb();
    const res = await new Promise<StoredAssetPayload | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredAssetPayload | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!res) return null;
    if (res.texturesRefId && (!res.textures || res.textures.length === 0)) {
      const bundle = await new Promise<StoredAssetPayload | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(res.texturesRefId!);
        req.onsuccess = () => resolve(req.result as StoredAssetPayload | undefined);
        req.onerror = () => reject(req.error);
      });
      if (bundle?.textures) {
        return { ...res, textures: bundle.textures };
      }
    }
    return res;
  } catch {
    return null;
  }
}

export async function listCachedAssets(): Promise<CachedAssetEntry[]> {
  try {
    const db = await openDb();
    const entries = await new Promise<CachedAssetEntry[]>((resolve, reject) => {
      const out: CachedAssetEntry[] = [];
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve(out);
          return;
        }
        const item = cursor.value as StoredAssetPayload | undefined;
        if (item && item.id && item.kind !== 'texture_bundle' && !item.id.startsWith('texbundle_')) {
          out.push({
            id: item.id,
            name: item.name,
            kind: item.kind,
            sizeBytes: computePayloadSize(item),
            createdAt: item.createdAt,
          });
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error);
    });
    return entries.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function deleteCachedAsset(id: string): Promise<void> {
  try {
    const db = await openDb();
    const target = await new Promise<StoredAssetPayload | undefined>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredAssetPayload | undefined);
      req.onerror = () => resolve(undefined);
    });
    let orphanBundleId: string | null = null;
    if (target?.texturesRefId) {
      const stillReferenced = await new Promise<boolean>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).openCursor();
        let found = false;
        req.onsuccess = () => {
          const cursor = req.result;
          if (!cursor) {
            resolve(found);
            return;
          }
          const item = cursor.value as StoredAssetPayload | undefined;
          if (item && item.id !== id && item.texturesRefId === target.texturesRefId) {
            found = true;
            resolve(true);
            return;
          }
          cursor.continue();
        };
        req.onerror = () => resolve(true);
      });
      if (!stillReferenced) {
        orphanBundleId = target.texturesRefId;
      }
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      if (orphanBundleId) store.delete(orphanBundleId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function saveModelChanges(state: SavedModelState): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MODEL_SAVES_STORE, 'readwrite');
      tx.objectStore(MODEL_SAVES_STORE).put(state);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors
  }
}

export async function getSavedModelChanges(key: string): Promise<SavedModelState | null> {
  try {
    const db = await openDb();
    const res = await new Promise<SavedModelState | undefined>((resolve, reject) => {
      const tx = db.transaction(MODEL_SAVES_STORE, 'readonly');
      const req = tx.objectStore(MODEL_SAVES_STORE).get(key);
      req.onsuccess = () => resolve(req.result as SavedModelState | undefined);
      req.onerror = () => reject(req.error);
    });
    return res || null;
  } catch {
    return null;
  }
}

export async function listSavedModelChanges(): Promise<SavedModelState[]> {
  try {
    const db = await openDb();
    const items = await new Promise<SavedModelState[]>((resolve, reject) => {
      const tx = db.transaction(MODEL_SAVES_STORE, 'readonly');
      const req = tx.objectStore(MODEL_SAVES_STORE).getAll();
      req.onsuccess = () => resolve((req.result as SavedModelState[]) || []);
      req.onerror = () => reject(req.error);
    });
    return items.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

export async function deleteSavedModelChanges(key: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MODEL_SAVES_STORE, 'readwrite');
      tx.objectStore(MODEL_SAVES_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function saveUserVaultRecord<T>(id: string, data: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(USER_SETTINGS_STORE, 'readwrite');
      tx.objectStore(USER_SETTINGS_STORE).put({ id, data, savedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors cleanly
  }
}

export async function loadUserVaultRecord<T>(id: string): Promise<T | null> {
  try {
    const db = await openDb();
    const res = await new Promise<{ id: string; data: T } | undefined>((resolve, reject) => {
      const tx = db.transaction(USER_SETTINGS_STORE, 'readonly');
      const req = tx.objectStore(USER_SETTINGS_STORE).get(id);
      req.onsuccess = () => resolve(req.result as { id: string; data: T } | undefined);
      req.onerror = () => reject(req.error);
    });
    return res?.data ?? null;
  } catch {
    return null;
  }
}

export type StorageAssetCategory =
  | 'model'
  | 'stage'
  | 'motion'
  | 'camera_motion'
  | 'audio'
  | 'stage_vmd';

export interface StorageLocalKeyInfo {
  key: string;
  sizeBytes: number;
  group: 'settings' | 'presets' | 'physics' | 'ui' | 'other';
}

export interface StorageAssetItemInfo {
  id: string;
  name: string;
  kind: StorageAssetCategory;
  sizeBytes: number;
  bundleBytes: number;
  createdAt: number;
  texturesRefId?: string;
}

export interface StorageBreakdown {
  scannedAt: number;
  quotaBytes: number | null;
  browserUsageBytes: number | null;
  totalAssetsBytes: number;
  totalBundlesBytes: number;
  orphanBundleIds: string[];
  orphanBundlesBytes: number;
  modelSavesCount: number;
  modelSavesBytes: number;
  userSettingsCount: number;
  userSettingsBytes: number;
  localStorageBytes: number;
  localStorageKeys: StorageLocalKeyInfo[];
  byCategory: Record<StorageAssetCategory, { count: number; bytes: number }>;
  items: StorageAssetItemInfo[];
}

function estimateJsonBytes(value: unknown): number {
  try {
    const str = typeof value === 'string' ? value : JSON.stringify(value);
    return str ? str.length * 2 : 0;
  } catch {
    return 0;
  }
}

function classifyLocalKey(key: string): StorageLocalKeyInfo['group'] {
  const k = key.toLowerCase();
  if (k.includes('physics') || k.includes('jiggle') || k.includes('bhh')) return 'physics';
  if (k.includes('preset') || k.includes('camera')) return 'presets';
  if (k.includes('ui') || k.includes('fps') || k.includes('dock') || k.includes('player')) return 'ui';
  if (k.includes('mmd_studio') || k.includes('vault') || k.includes('setting') || k.includes('ab_loop') || k.includes('fun_testing') || k.includes('storage_mgr')) {
    return 'settings';
  }
  return 'other';
}

export function scanLocalStorageUsage(): { totalBytes: number; keys: StorageLocalKeyInfo[] } {
  const keys: StorageLocalKeyInfo[] = [];
  let totalBytes = 0;
  try {
    if (typeof localStorage === 'undefined') return { totalBytes: 0, keys: [] };
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const val = localStorage.getItem(key) ?? '';
      // UTF-16 code units = 2 bytes each in Chrome/Android WebView
      const sizeBytes = (key.length + val.length) * 2;
      totalBytes += sizeBytes;
      keys.push({
        key,
        sizeBytes,
        group: classifyLocalKey(key),
      });
    }
    keys.sort((a, b) => b.sizeBytes - a.sizeBytes);
  } catch {
    // Ignore storage access errors
  }
  return { totalBytes, keys };
}

export async function inspectStorageBreakdown(): Promise<StorageBreakdown> {
  const emptyCategories: Record<StorageAssetCategory, { count: number; bytes: number }> = {
    model: { count: 0, bytes: 0 },
    stage: { count: 0, bytes: 0 },
    motion: { count: 0, bytes: 0 },
    camera_motion: { count: 0, bytes: 0 },
    audio: { count: 0, bytes: 0 },
    stage_vmd: { count: 0, bytes: 0 },
  };

  let quotaBytes: number | null = null;
  let browserUsageBytes: number | null = null;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === 'number' && Number.isFinite(est.quota)) quotaBytes = est.quota;
      if (typeof est.usage === 'number' && Number.isFinite(est.usage)) browserUsageBytes = est.usage;
    }
  } catch {
    // Not supported on older WebViews
  }

  const localScan = scanLocalStorageUsage();
  const result: StorageBreakdown = {
    scannedAt: Date.now(),
    quotaBytes,
    browserUsageBytes,
    totalAssetsBytes: 0,
    totalBundlesBytes: 0,
    orphanBundleIds: [],
    orphanBundlesBytes: 0,
    modelSavesCount: 0,
    modelSavesBytes: 0,
    userSettingsCount: 0,
    userSettingsBytes: 0,
    localStorageBytes: localScan.totalBytes,
    localStorageKeys: localScan.keys,
    byCategory: emptyCategories,
    items: [],
  };

  try {
    const db = await openDb();
    const bundleSizes = new Map<string, number>();
    const referencedBundles = new Set<string>();
    const rawItems: StorageAssetItemInfo[] = [];

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        const item = cursor.value as StoredAssetPayload | undefined;
        if (item && item.id) {
          const sz = computePayloadSize(item);
          if (item.kind === 'texture_bundle' || item.id.startsWith('texbundle_')) {
            bundleSizes.set(item.id, sz);
            result.totalBundlesBytes += sz;
          } else {
            const cat = (item.kind in emptyCategories ? item.kind : 'model') as StorageAssetCategory;
            if (item.texturesRefId) referencedBundles.add(item.texturesRefId);
            rawItems.push({
              id: item.id,
              name: item.name,
              kind: cat,
              sizeBytes: sz,
              bundleBytes: 0,
              createdAt: item.createdAt || 0,
              texturesRefId: item.texturesRefId,
            });
          }
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error);
    });

    // Count how many items share each texture bundle so shared bundles aren't double-counted
    const bundleRefCounts = new Map<string, number>();
    for (let i = 0; i < rawItems.length; i++) {
      const refId = rawItems[i].texturesRefId;
      if (refId) bundleRefCounts.set(refId, (bundleRefCounts.get(refId) ?? 0) + 1);
    }

    for (let i = 0; i < rawItems.length; i++) {
      const info = rawItems[i];
      if (info.texturesRefId) {
        const bSize = bundleSizes.get(info.texturesRefId) ?? 0;
        const shareCount = Math.max(1, bundleRefCounts.get(info.texturesRefId) ?? 1);
        info.bundleBytes = Math.round(bSize / shareCount);
      }
      const totalForItem = info.sizeBytes + info.bundleBytes;
      result.totalAssetsBytes += info.sizeBytes;
      result.byCategory[info.kind].count += 1;
      result.byCategory[info.kind].bytes += totalForItem;
      result.items.push(info);
    }

    bundleSizes.forEach((sz, id) => {
      if (!referencedBundles.has(id)) {
        result.orphanBundleIds.push(id);
        result.orphanBundlesBytes += sz;
      }
    });

    // Model saves store
    await new Promise<void>((resolve) => {
      const tx = db.transaction(MODEL_SAVES_STORE, 'readonly');
      const req = tx.objectStore(MODEL_SAVES_STORE).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        result.modelSavesCount += 1;
        result.modelSavesBytes += estimateJsonBytes(cursor.value);
        cursor.continue();
      };
      req.onerror = () => resolve();
    });

    // User settings store
    await new Promise<void>((resolve) => {
      const tx = db.transaction(USER_SETTINGS_STORE, 'readonly');
      const req = tx.objectStore(USER_SETTINGS_STORE).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        result.userSettingsCount += 1;
        result.userSettingsBytes += estimateJsonBytes(cursor.value);
        cursor.continue();
      };
      req.onerror = () => resolve();
    });
  } catch {
    // Return partial breakdown gracefully
  }

  return result;
}

export async function deleteOrphanTextureBundles(): Promise<number> {
  try {
    const breakdown = await inspectStorageBreakdown();
    if (breakdown.orphanBundleIds.length === 0) return 0;
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (let i = 0; i < breakdown.orphanBundleIds.length; i++) {
        store.delete(breakdown.orphanBundleIds[i]);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return breakdown.orphanBundleIds.length;
  } catch {
    return 0;
  }
}

export async function clearCachedAssetsByKind(kind: StorageAssetCategory): Promise<number> {
  try {
    const db = await openDb();
    const idsToDelete: string[] = [];
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        const item = cursor.value as StoredAssetPayload | undefined;
        if (item && item.id && item.kind === kind) {
          idsToDelete.push(item.id);
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
    });
    if (idsToDelete.length === 0) return 0;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (let i = 0; i < idsToDelete.length; i++) {
        store.delete(idsToDelete[i]);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    await deleteOrphanTextureBundles();
    return idsToDelete.length;
  } catch {
    return 0;
  }
}

export async function clearAllCachedAssets(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function clearAllModelSaves(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MODEL_SAVES_STORE, 'readwrite');
      tx.objectStore(MODEL_SAVES_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export function clearLocalStorageKeys(keys: string[]): number {
  let removed = 0;
  try {
    if (typeof localStorage === 'undefined') return 0;
    for (let i = 0; i < keys.length; i++) {
      localStorage.removeItem(keys[i]);
      removed += 1;
    }
  } catch {
    // Ignore
  }
  return removed;
}

export async function pruneOldAssetsByLimit(
  targetBytes: number,
  protectIds: ReadonlySet<string>,
  alsoClearModelSaves = false
): Promise<{ deletedCount: number; freedBytes: number }> {
  let deletedCount = 0;
  let freedBytes = 0;
  try {
    await deleteOrphanTextureBundles();
    const breakdown = await inspectStorageBreakdown();
    let total = breakdown.totalAssetsBytes + breakdown.totalBundlesBytes;
    if (total <= targetBytes) {
      if (alsoClearModelSaves && breakdown.modelSavesCount > 0) {
        await clearAllModelSaves();
        freedBytes += breakdown.modelSavesBytes;
      }
      return { deletedCount, freedBytes };
    }

    const candidates = breakdown.items
      .filter((it) => !protectIds.has(it.id))
      .sort((a, b) => a.createdAt - b.createdAt);

    for (let i = 0; i < candidates.length && total > targetBytes; i++) {
      const item = candidates[i];
      await deleteCachedAsset(item.id);
      const estFreed = item.sizeBytes + item.bundleBytes;
      total = Math.max(0, total - estFreed);
      freedBytes += estFreed;
      deletedCount += 1;
    }
    await deleteOrphanTextureBundles();
    if (alsoClearModelSaves && total > targetBytes) {
      await clearAllModelSaves();
      freedBytes += breakdown.modelSavesBytes;
    }
  } catch {
    // Ignore
  }
  return { deletedCount, freedBytes };
}
