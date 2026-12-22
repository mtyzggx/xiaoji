// Local-first store persisted in localStorage with schemaVersion,
// soft delete (30-day trash), change listeners, and debounced sync trigger.
import { getDefaultCategories } from './categories.js';
import { generateDueRecurringBills } from './recurring.js';
import { DEFAULT_PALETTE, PALETTE_IDS } from './themes.js';

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'xiaoji.state.v1';
export const SYNC_CFG_KEY = 'xiaoji.sync.config.v1';
export const SNAPSHOT_PREFIX = 'xiaoji.snapshot.';
export const TRASH_RETENTION_DAYS = 30;

export function uid(prefix = 'b') {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function todayYMD() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function nowHM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Format YYYY-MM-DD with Chinese weekday (e.g. "12月22日 周二" or "12月22日 周二 · 今天"). */
export function formatDateWithWeekday(dateStr, { includeRelative = false } = {}) {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(dateStr || '');
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  const dt = new Date(y, mo - 1, d, 12, 0, 0);
  const wk = `周${['日', '一', '二', '三', '四', '五', '六'][dt.getDay()]}`;
  const today = todayYMD();
  const curYear = parseInt(today.slice(0, 4), 10);
  const datePart = y === curYear ? `${mo}月${d}日` : `${y}年${mo}月${d}日`;
  const base = `${datePart} ${wk}`;
  if (!includeRelative) return base;
  if (dateStr === today) return `${base} · 今天`;
  const yDate = new Date();
  yDate.setDate(yDate.getDate() - 1);
  const yesterday = `${yDate.getFullYear()}-${String(yDate.getMonth() + 1).padStart(2, '0')}-${String(yDate.getDate()).padStart(2, '0')}`;
  if (dateStr === yesterday) return `${base} · 昨天`;
  return base;
}

export function createInitialState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    bills: [],
    categories: getDefaultCategories(),
    rules: [],
    budgets: {
      monthlyTotal: 0,
      categories: {},
      updatedAt: 0,
    },
    settings: {
      theme: 'system', // 'light' | 'dark' | 'system'
      palette: DEFAULT_PALETTE,
      updatedAt: 0,
    },
    meta: {
      lastSyncedAt: null,
      lastSha: null,
      dirty: false,
    },
  };
}

function normalizeState(raw) {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    schemaVersion: SCHEMA_VERSION,
    bills: Array.isArray(raw.bills) ? raw.bills : [],
    categories: {
      expense: Array.isArray(raw.categories?.expense) && raw.categories.expense.length
        ? raw.categories.expense
        : base.categories.expense,
      income: Array.isArray(raw.categories?.income) && raw.categories.income.length
        ? raw.categories.income
        : base.categories.income,
    },
    rules: Array.isArray(raw.rules) ? raw.rules : [],
    budgets: {
      monthlyTotal: Math.round(Number(raw.budgets?.monthlyTotal) || 0),
      categories: raw.budgets?.categories && typeof raw.budgets.categories === 'object'
        ? { ...raw.budgets.categories }
        : {},
      updatedAt: Number(raw.budgets?.updatedAt) || 0,
    },
    settings: {
      theme: ['light', 'dark', 'system'].includes(raw.settings?.theme) ? raw.settings.theme : 'system',
      palette: PALETTE_IDS.includes(raw.settings?.palette) ? raw.settings.palette : DEFAULT_PALETTE,
      updatedAt: Number(raw.settings?.updatedAt) || 0,
    },
    meta: {
      lastSyncedAt: raw.meta?.lastSyncedAt || null,
      lastSha: raw.meta?.lastSha || null,
      dirty: Boolean(raw.meta?.dirty),
    },
  };
}

let state = createInitialState();
const listeners = new Set();
let pushTimer = null;
let onDirtyCallback = null;

export function setOnDirtyCallback(fn) {
  onDirtyCallback = fn;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      state = normalizeState(JSON.parse(raw));
    } else {
      state = createInitialState();
    }
  } catch {
    state = createInitialState();
  }
  return state;
}

export function getState() {
  return state;
}

function persistLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded - ignore gracefully
  }
}

function emit() {
  for (const fn of listeners) {
    try {
      fn(state);
    } catch (e) {
      console.error('store listener error', e);
    }
  }
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function schedulePush() {
  state.meta.dirty = true;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    if (onDirtyCallback) onDirtyCallback();
  }, 4000);
}

export function commit(mutator, { sync = true } = {}) {
  mutator(state);
  if (sync) {
    state.meta.dirty = true;
  }
  persistLocal();
  emit();
  if (sync) schedulePush();
}

export function sortBills(bills) {
  return bills.sort((a, b) => {
    const ka = `${a.date || ''} ${a.time || '00:00'}`;
    const kb = `${b.date || ''} ${b.time || '00:00'}`;
    if (ka !== kb) return ka < kb ? 1 : -1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

// === Bill operations ===
export function addBill(data) {
  const now = Date.now();
  const type = data.type === 'income' ? 'income' : 'expense';
  const amount = Math.max(0, Math.round(Number(data.amount) || 0));
  const reimb = type === 'expense'
    ? Math.min(amount, Math.max(0, Math.round(Number(data.reimbursedAmount) || 0)))
    : 0;
  const bill = {
    id: data.id || uid('b'),
    type,
    amount,
    ...(reimb > 0 ? { reimbursedAmount: reimb } : {}),
    categoryId: data.categoryId,
    date: data.date || todayYMD(),
    time: data.time || nowHM(),
    note: String(data.note || '').trim(),
    ...(data.importBatchId ? { importBatchId: data.importBatchId } : {}),
    ...(data.fingerprint ? { fingerprint: data.fingerprint } : {}),
    ...(data.ruleId ? { ruleId: data.ruleId } : {}),
    ...(data.billingPeriod ? { billingPeriod: data.billingPeriod } : {}),
    createdAt: data.createdAt || now,
    updatedAt: now,
    deletedAt: null,
  };
  commit((s) => {
    s.bills.unshift(bill);
    sortBills(s.bills);
  });
  return bill;
}

export function addBillsBatch(billList) {
  if (!billList.length) return [];
  const now = Date.now();
  const created = billList.map((data) => {
    const type = data.type === 'income' ? 'income' : 'expense';
    const amount = Math.max(0, Math.round(Number(data.amount) || 0));
    const reimb = type === 'expense'
      ? Math.min(amount, Math.max(0, Math.round(Number(data.reimbursedAmount) || 0)))
      : 0;
    return {
      id: data.id || uid('b'),
      type,
      amount,
      ...(reimb > 0 ? { reimbursedAmount: reimb } : {}),
      categoryId: data.categoryId,
      date: data.date || todayYMD(),
      time: data.time || '12:00',
      note: String(data.note || '').trim(),
      ...(data.importBatchId ? { importBatchId: data.importBatchId } : {}),
      ...(data.fingerprint ? { fingerprint: data.fingerprint } : {}),
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
  });
  commit((s) => {
    s.bills.push(...created);
    sortBills(s.bills);
  });
  return created;
}

export function updateBill(id, patch) {
  let updated = null;
  commit((s) => {
    const b = s.bills.find((x) => x.id === id);
    if (!b) return;
    Object.assign(b, patch, { updatedAt: Date.now() });
    b.amount = Math.max(0, Math.round(Number(b.amount) || 0));
    if (b.type !== 'expense') {
      delete b.reimbursedAmount;
    } else if (patch.reimbursedAmount !== undefined || b.reimbursedAmount !== undefined) {
      const r = Math.min(b.amount, Math.max(0, Math.round(Number(b.reimbursedAmount) || 0)));
      if (r > 0) b.reimbursedAmount = r;
      else delete b.reimbursedAmount;
    }
    sortBills(s.bills);
    updated = { ...b };
  });
  return updated;
}

export function softDeleteBill(id) {
  const now = Date.now();
  commit((s) => {
    const b = s.bills.find((x) => x.id === id);
    if (!b) return;
    b.deletedAt = now;
    b.updatedAt = now;
  });
}

export function softDeleteBills(ids) {
  const idSet = new Set(ids);
  const now = Date.now();
  commit((s) => {
    for (const b of s.bills) {
      if (idSet.has(b.id) && !b.deletedAt) {
        b.deletedAt = now;
        b.updatedAt = now;
      }
    }
  });
}

export function restoreBill(id) {
  const now = Date.now();
  commit((s) => {
    const b = s.bills.find((x) => x.id === id);
    if (!b) return;
    b.deletedAt = null;
    b.updatedAt = now;
    sortBills(s.bills);
  });
}

export function purgeBill(id) {
  commit((s) => {
    s.bills = s.bills.filter((x) => x.id !== id);
  });
}

export function purgeAllTrash() {
  commit((s) => {
    s.bills = s.bills.filter((x) => !x.deletedAt);
  });
}

export function undoImportBatch(batchId) {
  const now = Date.now();
  let count = 0;
  commit((s) => {
    for (const b of s.bills) {
      if (b.importBatchId === batchId && !b.deletedAt) {
        b.deletedAt = now;
        b.updatedAt = now;
        count++;
      }
    }
  });
  return count;
}

export function getActiveBills() {
  return state.bills.filter((b) => !b.deletedAt);
}

export function getTrashBills() {
  const cutoff = Date.now() - TRASH_RETENTION_DAYS * 86400 * 1000;
  return state.bills
    .filter((b) => b.deletedAt && b.deletedAt >= cutoff)
    .sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
}

// === Recurring runner ===
export function runRecurringCatchUp() {
  const today = todayYMD();
  const created = generateDueRecurringBills(state.rules, state.bills, today, Date.now());
  if (created.length > 0) {
    commit((s) => {
      s.bills.push(...created);
      sortBills(s.bills);
    });
  }
  return created;
}

// === Sync config (strictly local only, NEVER uploaded) ===
export function getSyncConfig() {
  try {
    const raw = localStorage.getItem(SYNC_CFG_KEY);
    if (!raw) return { owner: '', token: '', repo: 'pwa-data', path: 'xiaoji/xiaoji.json' };
    const p = JSON.parse(raw);
    return {
      owner: String(p.owner || '').trim(),
      token: String(p.token || '').trim(),
      repo: 'pwa-data',
      path: 'xiaoji/xiaoji.json',
    };
  } catch {
    return { owner: '', token: '', repo: 'pwa-data', path: 'xiaoji/xiaoji.json' };
  }
}

export function saveSyncConfig({ owner, token }) {
  localStorage.setItem(
    SYNC_CFG_KEY,
    JSON.stringify({
      owner: String(owner || '').trim(),
      token: String(token || '').trim(),
      repo: 'pwa-data',
      path: 'xiaoji/xiaoji.json',
    })
  );
}

export function saveLocalSnapshot(reason = 'pre-sync') {
  try {
    const key = `${SNAPSHOT_PREFIX}${reason}.${Date.now()}`;
    const payload = {
      schemaVersion: state.schemaVersion,
      bills: state.bills,
      categories: state.categories,
      rules: state.rules,
      budgets: state.budgets,
    };
    localStorage.setItem(key, JSON.stringify(payload));
    // Keep only last 3 snapshots to conserve quota
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(SNAPSHOT_PREFIX)) keys.push(k);
    }
    keys.sort().reverse();
    for (const oldKey of keys.slice(3)) {
      localStorage.removeItem(oldKey);
    }
  } catch {
    // ignore quota issues
  }
}

export function getExportablePayload() {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    bills: state.bills,
    categories: state.categories,
    rules: state.rules,
    budgets: state.budgets,
  };
}

export function replaceStateFromMerged(merged, { sha, syncedAt, dirty = false } = {}) {
  state = normalizeState({
    ...merged,
    settings: state.settings,
    meta: {
      lastSyncedAt: syncedAt || state.meta.lastSyncedAt,
      lastSha: sha !== undefined ? sha : state.meta.lastSha,
      dirty,
    },
  });
  sortBills(state.bills);
  persistLocal();
  emit();
}

export function restoreFullBackup(payload) {
  saveLocalSnapshot('pre-restore');
  const next = normalizeState({
    schemaVersion: SCHEMA_VERSION,
    bills: payload.bills || [],
    categories: payload.categories || getDefaultCategories(),
    rules: payload.rules || [],
    budgets: payload.budgets || { monthlyTotal: 0, categories: {}, updatedAt: Date.now() },
    settings: state.settings,
    meta: { ...state.meta, dirty: true },
  });
  state = next;
  sortBills(state.bills);
  persistLocal();
  emit();
  schedulePush();
}

export function clearAllLocalData() {
  saveLocalSnapshot('pre-clear');
  const keepTheme = state.settings.theme;
  const keepPalette = state.settings.palette || DEFAULT_PALETTE;
  state = createInitialState();
  state.settings.theme = keepTheme;
  state.settings.palette = keepPalette;
  state.meta.dirty = false;
  persistLocal();
  emit();
}
