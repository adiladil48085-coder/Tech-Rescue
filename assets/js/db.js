/* =========================================================
   Tech Rescue IndexedDB Storage Layer (TechRescueDB)
   ========================================================= */
const TRDB = (() => {
  const DB_NAME = 'TechRescueDB';
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('files')) {
          db.createObjectStore('files', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('notes')) {
          db.createObjectStore('notes', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('assets')) {
          db.createObjectStore('assets', { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function tx(storeName, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(storeName, mode);
      const store = t.objectStore(storeName);
      const req = fn(store);
      t.oncomplete = () => resolve(req ? req.result : true);
      t.onerror = () => reject(t.error || (req && req.error));
    });
  }

  return {
    getAllFiles: () => tx('files', 'readonly', (s) => s.getAll()),
    getFile: (id) => tx('files', 'readonly', (s) => s.get(id)),
    putFile: (fileObj) => tx('files', 'readwrite', (s) => s.put(fileObj)),
    deleteFile: (id) => tx('files', 'readwrite', (s) => s.delete(id)),
    clearFiles: () => tx('files', 'readwrite', (s) => s.clear()),

    getAllNotes: () => tx('notes', 'readonly', (s) => s.getAll()),
    putNote: (noteObj) => tx('notes', 'readwrite', (s) => s.put(noteObj)),
    deleteNote: (id) => tx('notes', 'readwrite', (s) => s.delete(id)),
    clearNotes: () => tx('notes', 'readwrite', (s) => s.clear()),

    getAsset: (key) => tx('assets', 'readonly', (s) => s.get(key)).then(r => r ? r.value : null),
    setAsset: (key, value) => tx('assets', 'readwrite', (s) => s.put({ key, value })),
    deleteAsset: (key) => tx('assets', 'readwrite', (s) => s.delete(key)),
    getAllAssets: () => tx('assets', 'readonly', (s) => s.getAll())
  };
})();
