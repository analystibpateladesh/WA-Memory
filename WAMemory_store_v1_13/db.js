// Local-only IndexedDB data layer. No remote requests or analytics.
const WAM_DB = "wamemory-local";
const WAM_VERSION = 1;
const WAM_STORE = "memories";
function wamOpenDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(WAM_DB, WAM_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(WAM_STORE)) {
        const store = db.createObjectStore(WAM_STORE, { keyPath: "id" });
        store.createIndex("savedAt", "savedAt", { unique: false });
        store.createIndex("category", "category", { unique: false });
        store.createIndex("reminderAt", "reminderAt", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function wamAll() {
  const db = await wamOpenDB();
  return new Promise((resolve, reject) => {
    const r = db.transaction(WAM_STORE, "readonly").objectStore(WAM_STORE).getAll();
    r.onsuccess = () => resolve(r.result || []);
    r.onerror = () => reject(r.error);
  });
}
async function wamGet(id) {
  const db = await wamOpenDB();
  return new Promise((resolve, reject) => {
    const r = db.transaction(WAM_STORE, "readonly").objectStore(WAM_STORE).get(id);
    r.onsuccess = () => resolve(r.result || null);
    r.onerror = () => reject(r.error);
  });
}
async function wamPut(item) {
  const db = await wamOpenDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(WAM_STORE, "readwrite");
    tx.objectStore(WAM_STORE).put(item);
    tx.oncomplete = () => resolve(item);
    tx.onerror = () => reject(tx.error);
  });
}
async function wamDelete(id) {
  const db = await wamOpenDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(WAM_STORE, "readwrite");
    tx.objectStore(WAM_STORE).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}
function wamId() {
  return "wam_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 9);
}
function wamFormatDate(ts) {
  if (!ts) return "Unavailable";
  try { return new Date(ts).toLocaleString(); } catch (_) { return "Unavailable"; }
}
async function wamRebuildAlarms() {
  try { await chrome.runtime.sendMessage({ type: "REBUILD_ALARMS" }); } catch (_) {}
}
