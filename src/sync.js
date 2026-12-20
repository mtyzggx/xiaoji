// Non-blocking background GitHub Contents API sync.
// Fixed repository: pwa-data (Private), fixed path: xiaoji/xiaoji.json.
// Never touches any other file in pwa-data.
// PAT is kept strictly in localStorage and NEVER uploaded.
import {
  getState,
  getSyncConfig,
  getExportablePayload,
  replaceStateFromMerged,
  saveLocalSnapshot,
  SCHEMA_VERSION,
} from './store.js';

let syncStatus = { state: 'idle', message: '', lastAt: null };
let syncListeners = new Set();
let inflight = false;

export function getSyncStatus() {
  return syncStatus;
}

export function onSyncStatus(fn) {
  syncListeners.add(fn);
  return () => syncListeners.delete(fn);
}

function setStatus(state, message = '') {
  syncStatus = {
    state,
    message,
    lastAt: state === 'ok' ? new Date().toISOString() : syncStatus.lastAt,
  };
  for (const fn of syncListeners) {
    try {
      fn(syncStatus);
    } catch {
      // ignore
    }
  }
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const clean = String(b64 || '').replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function itemTimestamp(item) {
  return Math.max(Number(item?.updatedAt) || 0, Number(item?.deletedAt) || 0);
}

function mergeArrayById(localArr = [], remoteArr = []) {
  const map = new Map();
  for (const it of remoteArr) {
    if (it && it.id) map.set(it.id, it);
  }
  for (const it of localArr) {
    if (!it || !it.id) continue;
    const prev = map.get(it.id);
    if (!prev) {
      map.set(it.id, it);
    } else if (itemTimestamp(it) >= itemTimestamp(prev)) {
      map.set(it.id, it);
    }
  }
  return Array.from(map.values());
}

/**
 * Pure merge function for local and remote payloads.
 * Safe LWW merge per record id using max(updatedAt, deletedAt).
 */
export function mergePayloads(local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const bills = mergeArrayById(local.bills, remote.bills);
  const categories = {
    expense: mergeArrayById(local.categories?.expense, remote.categories?.expense),
    income: mergeArrayById(local.categories?.income, remote.categories?.income),
  };
  const rules = mergeArrayById(local.rules, remote.rules);
  const localBudTs = Number(local.budgets?.updatedAt) || 0;
  const remoteBudTs = Number(remote.budgets?.updatedAt) || 0;
  const budgets = localBudTs >= remoteBudTs ? local.budgets : remote.budgets;

  return {
    schemaVersion: SCHEMA_VERSION,
    bills,
    categories,
    rules,
    budgets,
  };
}

function apiUrl(cfg) {
  return `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cfg.path}`;
}

function authHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

async function fetchRemote(cfg) {
  const res = await fetch(apiUrl(cfg), {
    method: 'GET',
    headers: authHeaders(cfg.token),
    cache: 'no-store',
  });
  if (res.status === 404) {
    return { exists: false, sha: null, data: null };
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 120)}`);
  }
  const json = await res.json();
  const contentStr = base64ToUtf8(json.content);
  const data = JSON.parse(contentStr);
  return { exists: true, sha: json.sha, data };
}

async function pushRemote(cfg, payload, sha) {
  const body = {
    message: `chore(xiaoji): sync ${new Date().toISOString()}`,
    content: utf8ToBase64(JSON.stringify(payload)),
    ...(sha ? { sha } : {}),
  };
  const res = await fetch(apiUrl(cfg), {
    method: 'PUT',
    headers: {
      ...authHeaders(cfg.token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (res.status === 409 || res.status === 422) {
    return { conflict: true, status: res.status };
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 120)}`);
  }
  const json = await res.json();
  return { conflict: false, sha: json.content?.sha || sha };
}

/**
 * Pull & merge remote data, and push back if local has changes or remote doesn't exist yet.
 * Handles 404 (first file creation) and 409/422 (refetch, re-merge, retry up to 3 times).
 */
export async function syncNow({ forcePush = false } = {}) {
  const cfg = getSyncConfig();
  if (!cfg.owner || !cfg.token) {
    setStatus('unconfigured', '未配置同步');
    return { ok: false, reason: 'unconfigured' };
  }
  if (inflight) return { ok: false, reason: 'busy' };
  inflight = true;
  setStatus('syncing', '正在同步...');

  try {
    const state = getState();
    const firstMerge = !state.meta.lastSyncedAt;

    for (let attempt = 0; attempt < 3; attempt++) {
      const remote = await fetchRemote(cfg);
      const localPayload = getExportablePayload();

      if (!remote.exists) {
        // 404: First time creating xiaoji/xiaoji.json
        const pushed = await pushRemote(cfg, localPayload, null);
        if (pushed.conflict) continue;
        const ts = new Date().toISOString();
        replaceStateFromMerged(localPayload, { sha: pushed.sha, syncedAt: ts, dirty: false });
        setStatus('ok', '已创建云端文件');
        return { ok: true, created: true };
      }

      if (firstMerge && attempt === 0) {
        saveLocalSnapshot('pre-first-merge');
      }

      const merged = mergePayloads(localPayload, remote.data);
      const mergedStr = JSON.stringify({
        bills: merged.bills,
        categories: merged.categories,
        rules: merged.rules,
        budgets: merged.budgets,
      });
      const remoteStr = JSON.stringify({
        bills: remote.data?.bills || [],
        categories: remote.data?.categories || {},
        rules: remote.data?.rules || [],
        budgets: remote.data?.budgets || {},
      });

      const needsPush = forcePush || state.meta.dirty || mergedStr !== remoteStr;

      if (needsPush) {
        const pushed = await pushRemote(
          cfg,
          { schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), ...merged },
          remote.sha
        );
        if (pushed.conflict) {
          // 409 / 422: refetch and re-merge
          continue;
        }
        const ts = new Date().toISOString();
        replaceStateFromMerged(merged, { sha: pushed.sha, syncedAt: ts, dirty: false });
        setStatus('ok', '已同步至云端');
        return { ok: true, pushed: true };
      } else {
        const ts = new Date().toISOString();
        replaceStateFromMerged(merged, { sha: remote.sha, syncedAt: ts, dirty: false });
        setStatus('ok', '已是最新');
        return { ok: true, pushed: false };
      }
    }

    setStatus('error', '同步冲突，请重试');
    return { ok: false, reason: 'conflict' };
  } catch (err) {
    setStatus('error', err?.message || '同步失败');
    return { ok: false, reason: 'error', error: err };
  } finally {
    inflight = false;
  }
}

export function isSyncConfigured() {
  const cfg = getSyncConfig();
  return Boolean(cfg.owner && cfg.token);
}
