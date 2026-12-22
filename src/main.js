// App bootstrap: strictly Local-First zero-blocking boot, recurring catch-up,
// theme management (dynamic theme-color), SW registration, and delayed background sync.
import { loadState, getState, subscribe, setOnDirtyCallback, runRecurringCatchUp } from './store.js';
import { syncNow, getSyncStatus, onSyncStatus, isSyncConfigured } from './sync.js';
import { iconSvg } from './icons.js';
import { getPalette } from './themes.js';
import { renderHome } from './ui/home.js';
import { renderBillsView } from './ui/bills.js';
import { renderStats } from './ui/stats.js';
import { renderSettings, resetSettingsUi, openSyncSheet, openBudgetSheet, openRulesSheet } from './ui/settings.js';
import { openAddSheet } from './ui/add-sheet.js';
import { showToast, isOverlayOpen, isOverlayTransitioning, onBeforeOpaqueClose, onOverlayIdle } from './ui/confirm.js';

let currentTab = 'home';

function applyTheme(pref, palettePref) {
  const settings = getState().settings || {};
  const mode = pref || settings.theme || 'system';
  const palette = getPalette(palettePref || settings.palette);
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effective = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
  if (document.documentElement.getAttribute('data-theme') !== effective) {
    document.documentElement.setAttribute('data-theme', effective);
  }
  if (document.documentElement.getAttribute('data-palette') !== palette.id) {
    document.documentElement.setAttribute('data-palette', palette.id);
  }

  // Update single theme-color meta in place only when changed to avoid iOS status bar repaint
  const bg = effective === 'dark' ? palette.darkBg : palette.lightBg;
  let meta = document.getElementById('meta-theme-color') || document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.id = 'meta-theme-color';
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  if (meta.getAttribute('content') !== bg) {
    meta.setAttribute('content', bg);
  }
}

function renderNav() {
  const nav = document.getElementById('tab-bar');
  if (!nav) return;
  nav.innerHTML = `
    <button type="button" class="tab-item ${currentTab === 'home' ? 'active' : ''}" data-tab="home">
      ${iconSvg('home', 22)}
      <span>概览</span>
    </button>
    <button type="button" class="tab-item ${currentTab === 'bills' ? 'active' : ''}" data-tab="bills">
      ${iconSvg('receipt', 22)}
      <span>明细</span>
    </button>
    <button type="button" class="tab-fab" data-fab aria-label="记一笔">
      ${iconSvg('plus', 26)}
    </button>
    <button type="button" class="tab-item ${currentTab === 'stats' ? 'active' : ''}" data-tab="stats">
      ${iconSvg('barChart', 22)}
      <span>统计</span>
    </button>
    <button type="button" class="tab-item ${currentTab === 'settings' ? 'active' : ''}" data-tab="settings">
      ${iconSvg('settings', 22)}
      <span>设置</span>
    </button>
  `;

  nav.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  nav.querySelector('[data-fab]').addEventListener('click', () => openAddSheet());
}

function switchTab(tab) {
  currentTab = tab;
  if (tab === 'settings') resetSettingsUi();
  const main = document.getElementById('app-main');
  if (main) main.scrollTop = 0;
  renderNav();
  renderCurrentView();
}

const actions = {
  switchTab,
  openAdd: (presetDate = null) => openAddSheet({ presetDate }),
  openEdit: (bill) => openAddSheet({ editBill: bill }),
  openSync: () => openSyncSheet(),
  openBudget: () => openBudgetSheet(),
  openRules: () => openRulesSheet(),
  applyTheme,
};

function renderCurrentView() {
  const main = document.getElementById('app-main');
  if (!main) return;
  const state = getState();
  const syncStatus = getSyncStatus();

  if (currentTab === 'home') renderHome(main, state, syncStatus, actions);
  else if (currentTab === 'bills') renderBillsView(main, state, actions);
  else if (currentTab === 'stats') renderStats(main, state);
  else if (currentTab === 'settings') renderSettings(main, state, actions);
}

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then((reg) => {
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              showToast('发现新版本', {
                actionLabel: '更新',
                onAction: () => {
                  nw.postMessage({ type: 'SKIP_WAITING' });
                  setTimeout(() => window.location.reload(), 200);
                },
                duration: 6000,
              });
            }
          });
        });
      })
      .catch(() => {
        // SW registration failed (e.g., file:// preview)
      });
  });
}

function boot() {
  // Strip cache-busting query param added by manual update check
  if (window.location.search.includes('_u=')) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('_u');
      const cleanSearch = url.searchParams.toString();
      window.history.replaceState(null, '', url.pathname + (cleanSearch ? `?${cleanSearch}` : '') + url.hash);
    } catch {
      // ignore
    }
  }

  loadState();
  applyTheme();

  // Listen to OS color scheme changes when set to 'system'
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener?.('change', () => {
      if ((getState().settings?.theme || 'system') === 'system') applyTheme('system');
    });
  }

  // Catch up any due recurring bills locally right away
  const generated = runRecurringCatchUp();

  // First paint immediately from local storage (zero network wait)
  renderNav();
  renderCurrentView();

  if (generated.length > 0) {
    showToast(`已自动补记 ${generated.length} 笔到期定期账单`, { tone: 'ok' });
  }

  let pendingViewRender = false;
  const scheduleViewRender = () => {
    if (isOverlayTransitioning() || isOverlayOpen()) {
      pendingViewRender = true;
      return;
    }
    pendingViewRender = false;
    renderCurrentView();
  };

  onBeforeOpaqueClose(() => {
    if (pendingViewRender) {
      pendingViewRender = false;
      renderCurrentView();
    }
  });

  onOverlayIdle(() => {
    if (pendingViewRender) {
      pendingViewRender = false;
      renderCurrentView();
    }
  });

  subscribe(scheduleViewRender);
  onSyncStatus(() => {
    if (currentTab === 'home' || currentTab === 'settings') scheduleViewRender();
  });

  // Wire debounced background push after local changes
  setOnDirtyCallback(() => {
    if (isSyncConfigured()) syncNow({ forcePush: true });
  });

  // Delayed non-blocking background pull after first render (~1.5s)
  setTimeout(() => {
    if (isSyncConfigured()) syncNow({ forcePush: false });
  }, 1500);

  registerSW();
}

boot();
