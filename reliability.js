/* StudyOS Stage 7 — Reliability, IndexedDB, Backup & Offline PWA
 * Keeps Stage 4–6 schedule/data models intact. Browser-local only; no cloud sync.
 */
(function () {
  'use strict';

  const S7_VERSION = '1.2.1';
  const DB_NAME = 'studyos-reliability';
  const DB_VERSION = 2;
  const STORE_STATE = 'appState';
  const STORE_SNAPSHOTS = 'snapshots';
  const STORE_META = 'meta';
  const STORE_SCHEDULE = 'canonicalSchedule';
  const LS_PRIMARY = 'studyos_core_app_v2';
  const LS_LEGACY = 'studyos_stage3_prototype_v1';
  const MAX_BACKUP_BYTES = 15 * 1024 * 1024;
  const MAX_SNAPSHOTS = 30;
  const S7_START = '2026-12-23';
  const S7_END = '2027-05-31';

  const s7OriginalSaveState = saveState;
  const s7OriginalRenderSettings = renderSettings;
  const s7OriginalExportJSON = exportJSON;
  const s7OriginalImportJSON = importJSON;
  const s7HeaderChip = document.querySelector('.offline-chip');
  if (s7HeaderChip) s7HeaderChip.id = 's7HeaderStatus';
  const s7ProfileSub = document.querySelector('.profile-sub');
  if (s7ProfileSub) s7ProfileSub.textContent = 'Student Planner · v1.2.1';
  let s7Db = null;
  let s7Ready = false;
  let s7StorageMode = 'starting';
  let s7StorageMessage = 'Xotira tekshirilmoqda…';
  let s7Mutation = 0;
  let s7Revision = 0;
  let s7WriteQueue = Promise.resolve();
  let s7LastWriteError = null;
  let s7InstallPrompt = null;
  let s7LastBackupDate = '';
  let s7PendingBeforeDb = null;
  let s7InitialWarnings = [];

  const s7Clone = value => JSON.parse(JSON.stringify(value ?? null));
  const s7Escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const s7IsObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const s7NowIso = () => new Date().toISOString();
  const s7TashkentDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const s7Bytes = text => new TextEncoder().encode(text).length;

  function s7NormalizeState(input, options = {}) {
    const x = s7IsObject(input) ? s7Clone(input) : {};
    const normalized = {
      ...x,
      schema: 2,
      schemaVersion: 2,
      records: s7IsObject(x.records) ? x.records : {},
      customTasks: Array.isArray(x.customTasks) ? x.customTasks : [],
      errors: Array.isArray(x.errors) ? x.errors : [],
      reviews: s7IsObject(x.reviews) ? x.reviews : {},
      focusSessions: Array.isArray(x.focusSessions) ? x.focusSessions : [],
      settings: s7IsObject(x.settings) ? x.settings : {},
      taskMeta: s7IsObject(x.taskMeta) ? x.taskMeta : {},
      pomodoro: s7IsObject(x.pomodoro) ? x.pomodoro : {
        mode: 'focus', durationSec: 1500, remainingSec: 1500, running: false,
        startedAt: null, elapsedBefore: 0, taskId: '', updatedAt: null
      }
    };
    // A running timer must never resume silently after browser restart.
    if (options.recoverInterruptedTimer && normalized.pomodoro.running) {
      normalized.pomodoro.running = false;
      normalized.pomodoro.startedAt = null;
      normalized.pomodoro.remainingSec = Math.max(0, Number(normalized.pomodoro.remainingSec) || Number(normalized.pomodoro.durationSec) || 1500);
    }
    return normalized;
  }

  function s7ValidateState(input) {
    if (!s7IsObject(input)) throw new Error('Backup ichida state obyekti topilmadi.');
    if (input.records !== undefined && !s7IsObject(input.records)) throw new Error('records formati noto‘g‘ri.');
    if (input.customTasks !== undefined && !Array.isArray(input.customTasks)) throw new Error('customTasks formati noto‘g‘ri.');
    if (input.errors !== undefined && !Array.isArray(input.errors)) throw new Error('errors formati noto‘g‘ri.');
    if (input.focusSessions !== undefined && !Array.isArray(input.focusSessions)) throw new Error('focusSessions formati noto‘g‘ri.');
    if (input.reviews !== undefined && !s7IsObject(input.reviews)) throw new Error('reviews formati noto‘g‘ri.');
    if (input.settings !== undefined && !s7IsObject(input.settings)) throw new Error('settings formati noto‘g‘ri.');
    if (input.taskMeta !== undefined && !s7IsObject(input.taskMeta)) throw new Error('taskMeta formati noto‘g‘ri.');
    if (input.pomodoro !== undefined && !s7IsObject(input.pomodoro)) throw new Error('Pomodoro formati noto‘g‘ri.');
    if (input.records && Object.values(input.records).some(value => !s7IsObject(value))) throw new Error('records ichida noto‘g‘ri yozuv bor.');
    if (input.customTasks && input.customTasks.some(value => !s7IsObject(value))) throw new Error('customTasks ichida noto‘g‘ri yozuv bor.');
    if (input.errors && input.errors.some(value => !s7IsObject(value))) throw new Error('errors ichida noto‘g‘ri yozuv bor.');
    if (input.focusSessions && input.focusSessions.some(value => !s7IsObject(value))) throw new Error('focusSessions ichida noto‘g‘ri yozuv bor.');
    const counts = [
      ['records', Object.keys(input.records || {}).length, 50000],
      ['customTasks', (input.customTasks || []).length, 10000],
      ['errors', (input.errors || []).length, 10000],
      ['focusSessions', (input.focusSessions || []).length, 50000],
      ['reviews', Object.keys(input.reviews || {}).length, 10000],
      ['taskMeta', Object.keys(input.taskMeta || {}).length, 50000]
    ];
    const tooLarge = counts.find(([, count, max]) => count > max);
    if (tooLarge) throw new Error(`${tooLarge[0]} yozuvlari soni xavfsiz chegaradan oshgan.`);
    return true;
  }

  function s7FnvChecksum(text) {
    // Deterministic integrity fallback; this is not a cryptographic signature.
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return 'fnv1a32:' + (hash >>> 0).toString(16).padStart(8, '0');
  }

  async function s7Checksum(text) {
    if (window.crypto?.subtle) {
      try {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return 'sha256:' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      } catch (error) { /* Continue with the deterministic fallback below. */ }
    }
    return s7FnvChecksum(text);
  }

  async function s7VerifyChecksum(text, expected) {
    if (typeof expected !== 'string') return false;
    if (expected.startsWith('fnv1a32:')) return s7FnvChecksum(text) === expected;
    if (expected.startsWith('sha256:')) {
      if (!window.crypto?.subtle) throw new Error('SHA-256 backupni tekshirish uchun ilovani HTTPS yoki localhost orqali oching.');
      return (await s7Checksum(text)) === expected;
    }
    return false;
  }

  function s7OpenDb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('IndexedDB bu brauzerda mavjud emas.'));
      let request;
      try { request = indexedDB.open(DB_NAME, DB_VERSION); }
      catch (error) { reject(error); return; }
      const timeout = setTimeout(() => reject(new Error('IndexedDB ochilishi vaqt tugadi.')), 10000);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_STATE)) db.createObjectStore(STORE_STATE, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          const store = db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(STORE_SCHEDULE)) db.createObjectStore(STORE_SCHEDULE, { keyPath: 'key' });
      };
      request.onsuccess = () => {
        clearTimeout(timeout);
        s7Db = request.result;
        s7Db.onversionchange = () => { s7Db.close(); s7Db = null; };
        resolve(s7Db);
      };
      request.onerror = () => { clearTimeout(timeout); reject(request.error || new Error('IndexedDB ochilmadi.')); };
      request.onblocked = () => { clearTimeout(timeout); reject(new Error('IndexedDB boshqa ochiq oynada bloklangan.')); };
    });
  }

  function s7Request(storeName, mode, action) {
    return new Promise((resolve, reject) => {
      if (!s7Db) return reject(new Error('IndexedDB ulanmagan.'));
      let tx;
      try { tx = s7Db.transaction(storeName, mode); }
      catch (error) { reject(error); return; }
      const store = tx.objectStore(storeName);
      let req;
      try { req = action(store); } catch (error) { reject(error); return; }
      let result;
      if (req) {
        req.onsuccess = () => { result = req.result; };
        req.onerror = () => reject(req.error || new Error('IndexedDB so‘rovi bajarilmadi.'));
      }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error('IndexedDB tranzaksiyasi bajarilmadi.'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB tranzaksiyasi bekor qilindi.'));
    });
  }

  const s7Get = (store, key) => s7Request(store, 'readonly', objectStore => objectStore.get(key));
  const s7Put = (store, value) => s7Request(store, 'readwrite', objectStore => objectStore.put(value));
  const s7GetAll = store => s7Request(store, 'readonly', objectStore => objectStore.getAll());
  const s7Delete = (store, key) => s7Request(store, 'readwrite', objectStore => objectStore.delete(key));

  function s7ReadLocalState() {
    const candidates = [];
    const preboot = window.__STUDYOS_PREBOOT_STORAGE || {};
    for (const key of [LS_PRIMARY, LS_LEGACY]) {
      try {
        // Read the value captured before Stage 5's boot-time saveState() writes its compatibility mirror.
        const raw = Object.prototype.hasOwnProperty.call(preboot, key) ? preboot[key] : localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const candidate = parsed?.state && s7IsObject(parsed.state) ? parsed.state : parsed;
        if (s7IsObject(candidate) && s7IsObject(candidate.records)) {
          candidates.push({ key, state: s7NormalizeState(candidate, { recoverInterruptedTimer: true }), savedAt: Date.parse(parsed.savedAt || parsed.exportedAt || '') || 0 });
        }
      } catch (error) {
        s7InitialWarnings.push(`${key} o‘qilmadi: ${error.message}`);
      }
    }
    candidates.sort((a, b) => b.savedAt - a.savedAt);
    return candidates[0] || { key: 'runtime-state', state: s7NormalizeState(state), savedAt: 0 };
  }

  async function s7WriteSnapshot(snapshotState, reason) {
    const text = JSON.stringify(snapshotState);
    const item = {
      id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      createdAt: s7NowIso(),
      date: s7TashkentDate(),
      reason: String(reason || 'Manual backup'),
      schemaVersion: 3,
      bytes: s7Bytes(text),
      checksum: await s7Checksum(text),
      state: s7Clone(snapshotState)
    };
    await s7Put(STORE_SNAPSHOTS, item);
    const all = (await s7GetAll(STORE_SNAPSHOTS)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    for (const old of all.slice(MAX_SNAPSHOTS)) await s7Delete(STORE_SNAPSHOTS, old.id);
    await s7Put(STORE_META, { key: 'lastSnapshotAt', value: item.createdAt });
    return item;
  }

  async function s7VerifyStateRecord(record) {
    if (!record || !s7IsObject(record.state)) return false;
    return s7VerifyChecksum(JSON.stringify(record.state), record.checksum);
  }

  async function s7FindRecoverySnapshot() {
    const items = (await s7GetAll(STORE_SNAPSHOTS)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    for (const item of items) {
      if (await s7VerifyChecksum(JSON.stringify(item.state), item.checksum)) return item;
    }
    return null;
  }

  async function s7PersistState(snapshotState, reason = 'autosave') {
    const copy = s7NormalizeState(snapshotState);
    const serialized = JSON.stringify(copy);
    const revision = ++s7Revision;
    const record = {
      key: 'current', revision, schemaVersion: 3, appVersion: S7_VERSION,
      updatedAt: s7NowIso(), bytes: s7Bytes(serialized), checksum: await s7Checksum(serialized), state: copy
    };
    await s7Put(STORE_STATE, record);
    s7LastPersistedAt = record.updatedAt;
    s7LastWriteError = null;
    s7StorageMode = 'indexeddb';
    s7StorageMessage = 'IndexedDB faol · local backup mirror';
    const today = s7TashkentDate();
    if (today >= S7_START && today <= S7_END && s7LastBackupDate !== today && reason !== 'migration') {
      s7LastBackupDate = today;
      try { await s7WriteSnapshot(copy, `Avtomatik kunlik zaxira · ${today}`); await s7Put(STORE_META, { key:'dailySnapshotDate', value:today }); }
      catch (error) { s7LastBackupDate = ''; s7InitialWarnings.push(`Kunlik snapshot olinmadi: ${error.message}`); }
    }
    s7UpdateStatusUI();
    return record;
  }

  function s7QueuePersist(snapshotState, reason) {
    s7WriteQueue = s7WriteQueue.then(() => s7PersistState(snapshotState, reason)).catch(error => {
      s7LastWriteError = error;
      s7StorageMode = 'degraded';
      s7StorageMessage = 'IndexedDB yozish xatosi · local backup saqlanmoqda';
      s7UpdateStatusUI();
      console.error('[StudyOS storage]', error);
    });
    return s7WriteQueue;
  }

  async function s7Flush() { await s7WriteQueue; }

  function s7UpdateStatusUI() {
    const text = s7StorageMessage;
    const status = document.getElementById('s7StorageState');
    if (status) {
      status.textContent = text;
      status.dataset.mode = s7StorageMode;
    }
    const chip = document.getElementById('s7HeaderStatus');
    if (chip) {
      chip.textContent = s7StorageMode === 'indexeddb' ? 'IndexedDB · Mahalliy baza' : (s7StorageMode === 'degraded' ? 'Backup rejimi' : text);
      chip.dataset.mode = s7StorageMode;
    }
    const sourceDetails = document.getElementById('s7ScheduleSourceStatus');
    if (sourceDetails && s7ScheduleSourceStatus.mode==='synced') sourceDetails.textContent = `Kanonik jadval: v${s7ScheduleSourceStatus.version} · SHA-256 ${String(s7ScheduleSourceStatus.sha256||'').slice(0,16)}… · IndexedDB bilan sinxron`;
    const details = document.getElementById('s7StorageDetails');
    if (details && s7Ready) details.textContent = `Oxirgi saqlash: ${s7LastPersistedAt ? new Date(s7LastPersistedAt).toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' }) : 'hali yo‘q'}`;
  }
  let s7LastPersistedAt = null;

  // Keep Stage 6's synchronous localStorage write-through for compatibility, then mirror to IndexedDB.
  saveState = function () {
    s7Mutation++;
    let result;
    try { result = s7OriginalSaveState.apply(this, arguments); }
    catch (error) { console.error('[StudyOS local backup]', error); }
    try {
      const snapshot = s7NormalizeState(state);
      if (s7Db) s7QueuePersist(snapshot, 'autosave');
      else { s7PendingBeforeDb = snapshot; s7StorageMessage = 'Xotira migratsiya qilinmoqda…'; s7UpdateStatusUI(); }
    } catch (error) {
      s7LastWriteError = error;
      s7StorageMode = 'degraded';
      s7StorageMessage = 'Ma’lumotni nusxalashda xato';
      s7UpdateStatusUI();
    }
    return result;
  };

  function s7SettingsPanel() {
    return `<section class="card card-pad s7-storage-card" aria-labelledby="s7StorageHeading">
      <div class="s7-storage-head"><div><div class="eyebrow">07 / DATA RELIABILITY</div><h2 class="section-title" id="s7StorageHeading">Ma’lumotlar xavfsizligi</h2><p class="small muted">Asosiy baza IndexedDB’da. localStorage eski relizlar bilan moslik va tezkor tiklash uchun saqlanadi.</p></div><span class="pill" id="s7StorageState" data-mode="${s7Escape(s7StorageMode)}">${s7Escape(s7StorageMessage)}</span></div>
      <div class="grid grid-3 s7-storage-metrics"><div class="s7-mini"><span class="eyebrow">PRIMARY STORAGE</span><strong>IndexedDB</strong><small>Mahalliy qurilma</small></div><div class="s7-mini"><span class="eyebrow">RECOVERY</span><strong>30 tagacha</strong><small>Versiyalangan snapshot</small></div><div class="s7-mini"><span class="eyebrow">SYNC</span><strong>Cloud yo‘q</strong><small>Faqat ushbu brauzer</small></div><div class="s7-mini"><span class="eyebrow">PWA SHELL</span><strong id="s7PwaState">Tekshirilmoqda</strong><small>Service Worker + Cache</small></div></div>
      <div class="s7-storage-actions"><button class="btn btn-dark" data-s7-action="backup-now">Hozir zaxira yaratish</button><button class="btn" data-s7-action="download-backup">To‘liq JSON backup</button><button class="btn" data-s7-action="restore-file">JSON’dan tiklash</button><button class="btn" data-s7-action="install-app" id="s7InstallBtn" disabled>Ilovani o‘rnatish</button><input type="file" id="s7BackupFile" accept="application/json,.json" hidden></div>
      <div class="s7-storage-details" id="s7ScheduleSourceStatus">Kanonik jadval IndexedDB bilan tekshirilmoqda…</div><div class="s7-storage-details" id="s7StorageDetails">${s7LastPersistedAt ? `Oxirgi saqlash: ${s7Escape(new Date(s7LastPersistedAt).toLocaleString('uz-UZ', { timeZone:'Asia/Tashkent' }))}` : 'Saqlash tizimi ishga tushmoqda…'}</div>
      <div class="divider"></div><div class="s7-snapshot-head"><div><div class="card-title">Tiklash nuqtalari</div><p class="tiny muted">Avtomatik kunlik, migratsiya va qo‘lda yaratilgan nusxalar. Eski 30 nusxadan ortig‘i eng yangilari saqlangan holda tozalanadi.</p></div><button class="btn btn-sm" data-s7-action="refresh-snapshots">Yangilash</button></div>
      <div id="s7SnapshotList" class="s7-snapshot-list"><p class="small muted">Zaxiralar yuklanmoqda…</p></div>
      <div class="s7-warning">Muhim: ma’lumotlar bulutga yuborilmaydi. Brauzer profili o‘chirilsa yoki qurilma almashtirilsa, tashqi JSON backup kerak. Ilovaning offline ishlashi uchun uni localhost yoki HTTPS orqali oching.</div>
    </section>`;
  }

  renderSettings = function () {
    const original = s7OriginalRenderSettings.apply(this, arguments);
    const output = original
      .replaceAll('StudyOS Stage 6 — vazifalar, fokus, Analytics va Error Log shu brauzerning localStorage xotirasi (schema v2, Stage 4 dan ko‘chiriladigan)da saqlanadi.', 'StudyOS Student Planner v1.1.0 — vazifalar, fokus, Analytics va Error Log IndexedDB asosiy bazasida saqlanadi; localStorage eski relizlar bilan moslik nusxasi sifatida ishlatiladi.')
      .replaceAll('<span class="pill">localStorage</span>', '<span class="pill">IndexedDB</span>')
      .replaceAll('StudyOS Stage 6 — Kalendar, uchta reja, vazifalar, faoliyatlar va natijalar faol. Ma’lumotlar shu brauzerda saqlanadi; bulutli sinxronlash va installable PWA ushbu relizga kiritilmagan.', 'StudyOS Student Planner v1.1.0 — Kalendar, uchta reja, vazifalar, faoliyatlar, natijalar va IndexedDB saqlash tizimi faol. Offline PWA Service Worker orqali ishlaydi; bulutli sinxronlash mavjud emas.')
      .replaceAll('bulutli sinxronlash va installable PWA ushbu relizga kiritilmagan.', 'Bulutli sinxronlash mavjud emas; offline PWA Service Worker orqali ishlaydi.')
      + s7SettingsPanel();
    setTimeout(() => { s7UpdateStatusUI(); s7RefreshSnapshots().catch(() => {}); }, 0);
    return output;
  };

  function s7Download(text, fileName, mime = 'application/json;charset=utf-8') {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function s7BuildBackup(source = 'manual-export') {
    await s7Flush();
    const normalized = s7NormalizeState(state);
    const stateText = JSON.stringify(normalized);
    return {
      app: 'StudyOS', backupVersion: 1, appVersion: S7_VERSION, schemaVersion: 3,
      scheduleSource:{ version:window.STUDYOS_SINGLE_SOURCE?.version || S7_VERSION, sha256:window.STUDYOS_SINGLE_SOURCE_SHA256 || null },
      exportedAt: s7NowIso(), timezone: 'Asia/Tashkent', range: { start: S7_START, end: S7_END, days: 160 },
      source, checksumAlgorithm: 'SHA-256 when available; FNV-1a fallback otherwise',
      checksum: await s7Checksum(stateText), state: normalized
    };
  }

  exportJSON = async function () {
    try {
      const payload = await s7BuildBackup('manual-export');
      s7Download(JSON.stringify(payload, null, 2), `studyos-student-backup-${s7TashkentDate()}.json`);
      toast('To‘liq StudyOS backup yuklab olindi.');
    } catch (error) {
      toast(`Backup yaratilmadi: ${error.message}`);
      console.error(error);
    }
  };

  async function s7RestoreFromPayload(payload) {
    if (!s7Db) throw new Error('IndexedDB tayyor emas. Sahifani yangilang va qayta urinib ko‘ring.');
    if (!s7IsObject(payload)) throw new Error('JSON hujjati obyekt bo‘lishi kerak.');
    const incoming = payload.state && s7IsObject(payload.state) ? payload.state : payload;
    s7ValidateState(incoming);
    const serialized = JSON.stringify(incoming);
    if (payload.checksum) {
      if (!(await s7VerifyChecksum(serialized, payload.checksum))) throw new Error('Checksum mos kelmadi. Fayl buzilgan yoki o‘zgartirilgan.');
    }
    const restored = s7NormalizeState(incoming, { recoverInterruptedTimer: true });
    // Validate all potentially large arrays before touching current data.
    if (restored.customTasks.length > 10000 || restored.errors.length > 10000 || Object.keys(restored.records).length > 50000) {
      throw new Error('Backup ichidagi yozuvlar soni xavfsiz chegaradan oshgan.');
    }
    await s7WriteSnapshot(s7NormalizeState(state), 'Importdan oldingi avtomatik zaxira');
    state = restored;
    saveState();
    await s7Flush();
    render();
    return true;
  }

  importJSON = function () {
    const input = document.getElementById('s7BackupFile');
    if (input) input.click();
    else s7OriginalImportJSON.apply(this, arguments);
  };

  async function s7RefreshSnapshots() {
    const root = document.getElementById('s7SnapshotList');
    if (!root) return;
    if (!s7Db) { root.innerHTML = '<p class="small muted">IndexedDB mavjud emas. JSON backup’dan foydalaning.</p>'; return; }
    try {
      const rows = (await s7GetAll(STORE_SNAPSHOTS)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      root.innerHTML = rows.length ? rows.map(item => `<div class="s7-snapshot-row"><div class="s7-snapshot-copy"><strong>${s7Escape(item.reason)}</strong><small>${s7Escape(new Date(item.createdAt).toLocaleString('uz-UZ', { timeZone:'Asia/Tashkent' }))} · ${(item.bytes / 1024).toFixed(1)} KB</small></div><button class="btn btn-sm" data-s7-action="restore-snapshot" data-id="${s7Escape(item.id)}">Tiklash</button></div>`).join('') : '<p class="small muted">Hali zaxira nusxasi yo‘q. “Hozir zaxira yaratish” tugmasini bosing.</p>';
    } catch (error) {
      root.innerHTML = `<p class="small" style="color:var(--danger)">Zaxiralar o‘qilmadi: ${s7Escape(error.message)}</p>`;
    }
  }

  async function s7RestoreSnapshot(id) {
    const item = await s7Get(STORE_SNAPSHOTS, id);
    if (!item) throw new Error('Tiklash nuqtasi topilmadi.');
    if (!(await s7VerifyChecksum(JSON.stringify(item.state), item.checksum))) throw new Error('Tiklash nuqtasi checksum tekshiruvidan o‘tmadi.');
    if (!confirm(`${item.reason}\n${new Date(item.createdAt).toLocaleString('uz-UZ')}\n\nJoriy ma’lumotlarni ushbu nusxa bilan almashtirasizmi? Avval joriy holat avtomatik saqlanadi.`)) return;
    await s7WriteSnapshot(s7NormalizeState(state), 'Snapshot tiklashdan oldingi zaxira');
    state = s7NormalizeState(item.state, { recoverInterruptedTimer: true });
    saveState();
    await s7Flush();
    render();
    toast('Tiklash nuqtasi muvaffaqiyatli tiklandi.');
    await s7RefreshSnapshots();
  }

  async function s7ManualBackup() {
    if (!s7Db) throw new Error('IndexedDB ishlamayapti; tashqi JSON backup’dan foydalaning.');
    const item = await s7WriteSnapshot(s7NormalizeState(state), 'Qo‘lda yaratilgan zaxira');
    toast('Zaxira nusxasi yaratildi.');
    await s7RefreshSnapshots();
    return item;
  }

  async function s7ResetWithBackup() {
    if (!s7Db) { toast('Xotira tizimi tayyor emas; ma’lumotlarni xavfsiz tozalab bo‘lmaydi.'); return; }
    if (!confirm('Barcha vazifa natijalari, baholar, fokus sessiyalari, xatolar va reviewlar tozalanadi. Kalendar va rejalar saqlanadi. Avval tiklash nusxasi yaratiladi. Davom etasizmi?')) return;
    if (s7Db) await s7WriteSnapshot(s7NormalizeState(state), 'Tozalashdan oldingi avtomatik zaxira');
    const preservedSettings = s7IsObject(state.settings) ? state.settings : {};
    state = s7NormalizeState({ settings: preservedSettings });
    saveState(); await s7Flush(); render(); toast('Ish ma’lumotlari tozalandi; avvalgi nusxa saqlandi.');
    await s7RefreshSnapshots();
  }

  // Replace Stage 5 reset branch: always snapshot before destructive reset.
  const s7PreviousHandleAction = handleAction;
  handleAction = function (button) {
    if (button?.dataset?.action === 'reset-data') {
      s7ResetWithBackup().catch(error => { toast(`Tozalash bekor qilindi: ${error.message}`); console.error(error); });
      return;
    }
    return s7PreviousHandleAction.apply(this, arguments);
  };

  async function s7HandleAction(action, button) {
    switch (action) {
      case 'backup-now': await s7ManualBackup(); break;
      case 'download-backup': await exportJSON(); break;
      case 'restore-file': importJSON(); break;
      case 'refresh-snapshots': await s7RefreshSnapshots(); break;
      case 'restore-snapshot': await s7RestoreSnapshot(button.dataset.id); break;
      case 'install-app':
        if (s7InstallPrompt) {
          s7InstallPrompt.prompt();
          await s7InstallPrompt.userChoice;
          s7InstallPrompt = null;
          const installButton = document.getElementById('s7InstallBtn');
          if (installButton) installButton.disabled = true;
        } else toast('O‘rnatish taklifi hozircha brauzer tomonidan berilmagan.');
        break;
    }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-s7-action]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    s7HandleAction(button.dataset.s7Action, button).catch(error => {
      console.error('[StudyOS action]', error);
      toast(`Amal bajarilmadi: ${error.message}`);
    });
  }, true);

  document.addEventListener('change', async event => {
    if (event.target.id !== 's7BackupFile') return;
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('Backup 15 MB dan katta.');
      const text = await file.text();
      let payload;
      try { payload = JSON.parse(text); } catch { throw new Error('JSON sintaksisi noto‘g‘ri.'); }
      if (!confirm('Backupdagi ma’lumotlar joriy ma’lumotlarni almashtiradi. Avval joriy holat alohida snapshot qilinadi. Davom etasizmi?')) return;
      await s7RestoreFromPayload(payload);
      toast('Backup tekshirildi va muvaffaqiyatli tiklandi.');
      await s7RefreshSnapshots();
    } catch (error) {
      toast(`Backup tiklanmadi: ${error.message}`);
      console.warn('[StudyOS restore rejected]', error.message);
    } finally { event.target.value = ''; }
  }, true);

  document.addEventListener('online', () => { s7UpdateNetworkStatus(); });
  document.addEventListener('offline', () => { s7UpdateNetworkStatus(); });
  function s7UpdateNetworkStatus() {
    const chip = document.getElementById('s7HeaderStatus');
    if (chip && !navigator.onLine) { chip.textContent = 'Offline · lokal ma’lumotlar'; chip.dataset.mode = 'offline'; }
    else if (chip && s7StorageMode === 'indexeddb') { chip.textContent = 'IndexedDB · Mahalliy baza'; chip.dataset.mode = 'indexeddb'; }
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); s7InstallPrompt = event;
    const button = document.getElementById('s7InstallBtn'); if (button) button.disabled = false;
  });
  window.addEventListener('appinstalled', () => { toast('StudyOS qurilmaga o‘rnatildi.'); s7InstallPrompt = null; });

  async function s7RegisterServiceWorker() {
    const pwaState = document.getElementById('s7PwaState');
    if (!('serviceWorker' in navigator)) { if (pwaState) pwaState.textContent = 'Qo‘llanmaydi'; return; }
    if (!window.isSecureContext) { if (pwaState) pwaState.textContent = 'HTTPS / localhost'; s7InitialWarnings.push('Service Worker uchun localhost yoki HTTPS kerak.'); return; }
    try {
      const reg = await navigator.serviceWorker.register('./service-worker.js', { scope: './' });
      if (pwaState) pwaState.textContent = navigator.serviceWorker.controller ? 'Faol · offline' : 'Ro‘yxatdan o‘tgan';
      navigator.serviceWorker.ready.then(() => { const current = document.getElementById('s7PwaState'); if (current) current.textContent = 'Faol · offline'; }).catch(() => {});
      if (reg.waiting) {
        const chip = document.getElementById('s7HeaderStatus');
        if (chip) chip.title = 'Yangi versiya mavjud. Sahifani yangilang.';
      }
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) toast('StudyOS yangilanishi tayyor. Sahifani yangilang.');
        });
      });
    } catch (error) {
      if (pwaState) pwaState.textContent = 'Ro‘yxatdan o‘tmadi';
      s7InitialWarnings.push(`Service Worker ro‘yxatdan o‘tmadi: ${error.message}`);
    }
  }

  let s7ScheduleSourceStatus = { mode:'not_synced', version:'1.2.1', sha256:null, updatedAt:null };
  async function s7SyncCanonicalSchedule() {
    const source = window.STUDYOS_SINGLE_SOURCE;
    const sha256 = window.STUDYOS_SINGLE_SOURCE_SHA256;
    if (!source || !sha256 || source.version !== '1.2.1') throw new Error('Kanonik jadval manbasi yuklanmagan yoki versiyasi noto‘g‘ri.');
    const current = await s7Get(STORE_SCHEDULE, 'canonical');
    if (!current || current.sha256 !== sha256) {
      const record = { key:'canonical', version:source.version, sha256, updatedAt:s7NowIso(), source:s7Clone(source) };
      await s7Put(STORE_SCHEDULE, record);
      await s7Put(STORE_META, { key:'canonicalSchedule', value:{ version:source.version, sha256, updatedAt:record.updatedAt } });
      s7ScheduleSourceStatus = { mode:'synced', version:source.version, sha256, updatedAt:record.updatedAt };
    } else {
      s7ScheduleSourceStatus = { mode:'synced', version:current.version, sha256:current.sha256, updatedAt:current.updatedAt };
    }
    return s7ScheduleSourceStatus;
  }

  async function s7Bootstrap() {
    const mutationAtStart = s7Mutation;
    const local = s7ReadLocalState();
    try {
      await s7OpenDb();
      await s7SyncCanonicalSchedule();
      const dailyMeta = await s7Get(STORE_META, 'dailySnapshotDate');
      s7LastBackupDate = dailyMeta?.value || '';
      let current = await s7Get(STORE_STATE, 'current');
      if (current && !(await s7VerifyStateRecord(current))) {
        s7InitialWarnings.push('IndexedDB asosiy yozuvining checksum’i mos kelmadi; tiklash nuqtalari tekshirildi.');
        const recovered = await s7FindRecoverySnapshot();
        if (recovered) {
          current = { key:'current', state: recovered.state, revision: Number(current.revision) || 0, updatedAt: recovered.createdAt };
          s7InitialWarnings.push(`Ma’lumotlar tiklash nuqtasidan qayta tiklandi: ${recovered.reason}`);
        } else current = null;
      }
      if (s7Mutation !== mutationAtStart) {
        // User changed data while the DB was opening; never overwrite their in-memory changes.
        await s7PersistState(s7NormalizeState(state), 'startup-race-safe');
      } else if (current && s7IsObject(current.state)) {
        const localTime = local.savedAt || 0;
        const dbTime = Date.parse(current.updatedAt || '') || 0;
        if (dbTime > localTime) {
          state = s7NormalizeState(current.state, { recoverInterruptedTimer: true });
          s7Revision = Number(current.revision) || 0;
          s7LastPersistedAt = current.updatedAt;
          s7OriginalSaveState();
          await s7PersistState(state, 'indexeddb-recovery');
          s7StorageMessage = 'IndexedDB’dan tiklandi · local backup yangilandi';
        } else {
          // Stage 5/6 localStorage is the compatible migration source if it is at least as new.
          state = s7NormalizeState(local.state);
          s7Revision = Number(current.revision) || 0;
          s7LastPersistedAt = current.updatedAt;
          await s7PersistState(state, 'local-mirror-reconcile');
        }
      } else {
        state = s7NormalizeState(local.state);
        await s7WriteSnapshot(state, `Birinchi migratsiya · ${local.key}`);
        await s7PersistState(state, 'migration');
        await s7Put(STORE_META, { key:'migration', value:{ from:local.key, at:s7NowIso(), sourceSchema:state.schemaVersion || 2, targetSchema:3 } });
        s7StorageMessage = 'IndexedDB tayyor · oldingi ma’lumotlar ko‘chirildi';
      }
      s7Ready = true;
      const profileSub = document.querySelector('.profile-sub');
      if (profileSub) profileSub.textContent = 'Student Planner · v1.2.1';
      s7LastPersistedAt = (await s7Get(STORE_STATE, 'current'))?.updatedAt || s7NowIso();
      s7StorageMode = 'indexeddb';
      s7UpdateStatusUI();
      if (typeof render === 'function') render();
      await s7RefreshSnapshots();
    } catch (error) {
      s7StorageMode = 'degraded';
      s7StorageMessage = `IndexedDB ishlamadi: ${error.message}`;
      s7LastWriteError = error;
      s7Ready = false;
      s7UpdateStatusUI();
      console.error('[StudyOS bootstrap]', error);
    }
    await s7RegisterServiceWorker();
  }

  // Detect another tab updating the local compatibility mirror; avoid silent overwrite.
  window.addEventListener('storage', event => {
    if (event.key === LS_PRIMARY || event.key === LS_LEGACY) {
      s7InitialWarnings.push('Boshqa brauzer oynasida ma’lumot yangilandi. So‘nggi o‘zgarishlarni ko‘rish uchun sahifani yangilang.');
      const status = document.getElementById('s7StorageDetails');
      if (status) status.textContent = 'Boshqa oynada ma’lumot o‘zgardi. Ziddiyatni oldini olish uchun sahifani yangilang.';
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') s7Flush().catch(() => {}); });
  window.addEventListener('pagehide', () => { try { s7OriginalSaveState(); } catch {} });

  // Small public diagnostics surface for QA and troubleshooting.
  window.StudyOSStorage = {
    version: S7_VERSION,
    ready: () => s7Ready,
    flush: s7Flush,
    status: () => ({ mode:s7StorageMode, message:s7StorageMessage, lastPersistedAt:s7LastPersistedAt, lastError:s7LastWriteError?.message || null, scheduleSource:{...s7ScheduleSourceStatus}, warnings:[...s7InitialWarnings] }),
    snapshots: s7RefreshSnapshots,
    backup: s7BuildBackup,
    restore: s7RestoreFromPayload
  };
  window.StudyOSStorageReady = s7Bootstrap();

})();
