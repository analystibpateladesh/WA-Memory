const DB_NAME = "wamemory-local";
const DB_VERSION = 1;
const STORE = "memories";

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const s = db.createObjectStore(STORE, { keyPath: "id" });
        s.createIndex("reminderAt", "reminderAt", { unique: false });
        s.createIndex("savedAt", "savedAt", { unique: false });
        s.createIndex("category", "category", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function getAll() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}
async function updateAlarms() {
  const memories = await getAll();
  await chrome.alarms.clearAll();
  const now = Date.now();
  const { wamLater = [] } = await chrome.storage.local.get("wamLater");
  for (const s of wamLater) if (!s.done) chrome.alarms.create("later-" + s.id, { when: Math.max(s.when, now + 5000) });
  for (const m of memories) {
    if (m.reminderAt && !m.reminderDone && !m.archived && m.reminderAt > now) {
      chrome.alarms.create("wam-" + m.id, { when: m.reminderAt });
    }
  }
}
chrome.runtime.onInstalled.addListener(() => updateAlarms().catch(console.error));
chrome.runtime.onStartup.addListener(() => updateAlarms().catch(console.error));
chrome.alarms.onAlarm.addListener(async alarm => {
  if (!alarm.name.startsWith("wam-")) return;
  const id = alarm.name.slice(4);
  const m = (await getAll()).find(x => x.id === id);
  if (!m || m.reminderDone || m.archived) return;
  const title = m.contactName ? `Reminder · ${m.contactName}` : "WAMemory reminder";
  const message = (m.comment || m.message || "You have a saved message to review").slice(0, 180);
  chrome.notifications.create("wam-notify-" + id, {
    type: "basic", iconUrl: "icons/icon128.png", title, message,
    priority: 2, requireInteraction: true
  });
  chrome.runtime.sendMessage({ type: "REMINDER_DUE", id }).catch(() => {});
});
chrome.notifications.onClicked.addListener(async notificationId => {
  if (!notificationId.startsWith("wam-notify-")) return;
  const id = notificationId.replace("wam-notify-", "");
  const url = chrome.runtime.getURL("dashboard.html#memory=" + encodeURIComponent(id));
  await chrome.tabs.create({ url });
});
chrome.commands.onCommand.addListener(async command => {
  if (command === "open-dashboard") {
    chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
    return;
  }
  if (command === "quick-save-message") {
    const [tab] = await chrome.tabs.query({ url: "https://web.whatsapp.com/*", active: true, currentWindow: true });
    if (tab) { try { await chrome.tabs.sendMessage(tab.id, { type: "QUICK_SAVE" }); } catch (_) {} }
    return;
  }
  if (command === "toggle-shield") {
    const tabs = await chrome.tabs.query({ url: "https://web.whatsapp.com/*" });
    for (const tab of tabs) {
      try { await chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_SHIELD" }); } catch (_) {}
    }
  }
});
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === "FETCH_MEDIA_URL" && typeof msg.url === "string") {
    (async () => {
      const u = new URL(msg.url);
      const allowed = /(^|\.)whatsapp\.net$|(^|\.)fbcdn\.net$|(^|\.)fbsbx\.com$|(^|\.)facebook\.com$/i.test(u.hostname);
      if (!allowed || !/^https:$/.test(u.protocol)) throw new Error("Unsupported media host");
      const response = await fetch(u.href, { credentials: "include", redirect: "follow" });
      if (!response.ok) throw new Error("Media server returned " + response.status);
      const blob = await response.blob();
      if (!blob.type.startsWith("image/") || blob.size > 18 * 1024 * 1024 || blob.size < 1024) throw new Error("Unsupported or oversized image");
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      sendResponse({ ok: true, type: blob.type, size: blob.size, dataUrl: "data:" + blob.type + ";base64," + btoa(binary) });
    })().catch(e => sendResponse({ ok: false, error: String(e) }));
    return true;
  }

  if (msg?.type === "REBUILD_ALARMS") {
    updateAlarms().then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === "OPEN_DASHBOARD") {
    chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
    sendResponse({ ok: true });
  }
  if (msg?.type === "SAVE_MEMORY" && msg.item) {
    (async () => {
      const db = await openDB();
      const item = msg.item;
      const toBlob = async f => f.dataUrl ? { name: f.name, type: f.type, size: f.size, quoted: f.quoted, preview: f.preview, blob: await (await fetch(f.dataUrl)).blob() } : f;
      item.attachments = await Promise.all((item.attachments || []).map(toBlob));
      item.attachment = item.attachments[0] || null;
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(item);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      await updateAlarms();
      sendResponse({ ok: true });
    })().catch(e => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
  if (msg?.type === "GET_ALL_MEMORIES") {
    getAll().then(items => sendResponse({ items })).catch(e => sendResponse({ error: String(e), items: [] }));
    return true;
  }
  if (msg?.type === "GET_MEMORY" && msg.id) {
    getAll().then(all => sendResponse({ item: all.find(x => x.id === msg.id) || null }))
      .catch(e => sendResponse({ error: String(e) }));
    return true;
  }
  if (msg?.type === "REMINDER_DUE") {
    sendResponse({ ok: true });
  }
});

// Send later: notify at the chosen time, then open the chat with the text filled in.
chrome.alarms.onAlarm.addListener(async alarm => {
  if (!alarm.name.startsWith("later-")) return;
  const { wamLater = [] } = await chrome.storage.local.get("wamLater");
  const s = wamLater.find(x => "later-" + x.id === alarm.name);
  if (!s) return;
  s.done = true;
  await chrome.storage.local.set({ wamLater });
  chrome.notifications.create(alarm.name, { type: "basic", iconUrl: "icons/icon128.png", title: "Time to send your message", message: s.text.slice(0, 180), requireInteraction: true });
});
chrome.notifications.onClicked.addListener(async id => {
  if (!id.startsWith("later-")) return;
  const { wamLater = [] } = await chrome.storage.local.get("wamLater");
  const s = wamLater.find(x => "later-" + x.id === id);
  if (s) chrome.tabs.create({ url: "https://web.whatsapp.com/send?phone=" + s.phone + "&text=" + encodeURIComponent(s.text) });
  chrome.notifications.clear(id);
});
