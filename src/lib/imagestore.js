// Full-size chart screenshots for history live in IndexedDB (localStorage is too small for images).
const DB = 'tv-images';
const STORE = 'images';
let dbPromise;

function db() {
  dbPromise ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function run(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const putImage = (id, blob) => run('readwrite', (s) => s.put(blob, id)).catch(() => {});
// Returns an in-memory copy: Safari can send stored files incompletely when they are uploaded directly.
export async function getImage(id) {
  try {
    const blob = await run('readonly', (s) => s.get(id));
    return blob ? new Blob([await blob.arrayBuffer()], { type: blob.type || 'image/jpeg' }) : null;
  } catch { return null; }
}
export const deleteImage = (id) => run('readwrite', (s) => s.delete(id)).catch(() => {});
export const clearImages = () => run('readwrite', (s) => s.clear()).catch(() => {});

// Keys: "<entry id>" for the main chart, "<entry id>.<confirmation id>" for confirmation charts.
export const entryImageKeys = (entry) => [entry.id, ...(entry.confirmations || []).map((c) => `${entry.id}.${c.id}`)];
export const deleteEntryImages = (entry) => Promise.all(entryImageKeys(entry).map(deleteImage));

// Remove images whose history entry no longer exists.
export async function pruneImages(keepIds) {
  const keys = (await run('readonly', (s) => s.getAllKeys()).catch(() => [])) || [];
  const keep = new Set(keepIds);
  await Promise.all(keys.filter((k) => !keep.has(String(k).split('.')[0])).map(deleteImage));
}
