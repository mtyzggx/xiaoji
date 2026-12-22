// Settings view and management sub-views: Theme, Categories + icon picker,
// Recurring Rules, Budgets, Cross-platform Import/Export, GitHub Sync,
// 30-day Trash, Clear Data, Version + Check Update.
import { iconSvg, ICON_GROUPS, searchIcons } from '../icons.js';
import { CATEGORY_COLORS, getTopCategories, getChildCategories, resolveCategoryDisplay } from '../categories.js';
import { formatCents, parseToCents, centsToPlainYuan } from '../money.js';
import { computeBudgetStatus, toMonthKey } from '../budget.js';
import { computeNextOccurrence, monthlyEquivalentCents } from '../recurring.js';
import { parseImportFile } from '../importers.js';
import { EXPORT_TEMPLATES, exportCSV, exportXLSX, exportFullJSONBackup, filterBillsByRange } from '../exporters.js';
import {
  getState,
  commit,
  uid,
  todayYMD,
  getSyncConfig,
  saveSyncConfig,
  getTrashBills,
  restoreBill,
  purgeBill,
  purgeAllTrash,
  addBillsBatch,
  undoImportBatch,
  restoreFullBackup,
  clearAllLocalData,
  runRecurringCatchUp,
  TRASH_RETENTION_DAYS,
} from '../store.js';
import { syncNow, getSyncStatus } from '../sync.js';
import { PALETTES, DEFAULT_PALETTE } from '../themes.js';
import { openSubView, confirmDialog, showToast, escHtml, buildBillSummaryHtml, buildBillAmountHtml, isOverlayTransitioning } from './confirm.js';

let paletteExpanded = false;

export function resetSettingsUi() {
  paletteExpanded = false;
}

export function renderSettings(container, state, actions) {
  const version = self.XJ_VERSION || '1.0.0';
  const syncCfg = getSyncConfig();
  const syncSt = getSyncStatus();
  const trashCount = getTrashBills().length;
  const activeRuleCount = (state.rules || []).filter((r) => !r.deletedAt && r.status === 'active').length;
  const theme = state.settings?.theme || 'system';
  const activePalette = state.settings?.palette || DEFAULT_PALETTE;
  const activePalObj = PALETTES.find((p) => p.id === activePalette) || PALETTES[0];
  const isDarkNow = document.documentElement.getAttribute('data-theme') === 'dark';
  const curSwBg = isDarkNow ? activePalObj.darkBg : activePalObj.lightBg;
  const curSwAccent = isDarkNow ? activePalObj.darkAccent : activePalObj.lightAccent;

  container.innerHTML = `
    <div class="page-head">
      <h1 class="page-title">设置</h1>
    </div>

    <section class="card menu-card">
      <div class="menu-row static">
        <span class="menu-ico">${iconSvg(theme === 'dark' ? 'moon' : 'sun', 18)}</span>
        <span class="menu-label">外观主题</span>
        <div class="seg-mini">
          <button type="button" class="seg-mini-btn ${theme === 'light' ? 'active' : ''}" data-theme="light">浅色</button>
          <button type="button" class="seg-mini-btn ${theme === 'dark' ? 'active' : ''}" data-theme="dark">深色</button>
          <button type="button" class="seg-mini-btn ${theme === 'system' ? 'active' : ''}" data-theme="system">系统</button>
        </div>
      </div>
      <div class="palette-wrap">
        <button type="button" class="menu-row palette-toggle" data-toggle-palette aria-expanded="${paletteExpanded ? 'true' : 'false'}">
          <span class="menu-ico" style="color:var(--accent)">${iconSvg('droplet', 18)}</span>
          <span class="menu-label">主题配色</span>
          <span class="palette-dot-mini" style="background:linear-gradient(135deg, ${curSwBg} 0% 42%, ${curSwAccent} 42% 100%)"></span>
          <span class="menu-meta">${escHtml(activePalObj.name)}</span>
          ${iconSvg('chevronRight', 16, `chev palette-chev ${paletteExpanded ? 'open' : ''}`)}
        </button>
        ${
          paletteExpanded
            ? `<div class="palette-grid" role="radiogroup" aria-label="选择主题配色">
                ${PALETTES.map((p) => {
                  const active = p.id === activePalette;
                  const swBg = isDarkNow ? p.darkBg : p.lightBg;
                  const swAccent = isDarkNow ? p.darkAccent : p.lightAccent;
                  return `
                    <button type="button" class="palette-item ${active ? 'active' : ''}" data-palette="${p.id}" role="radio" aria-checked="${active ? 'true' : 'false'}" title="${escHtml(p.name)} · ${escHtml(p.desc)}">
                      <span class="palette-swatch" style="background:linear-gradient(135deg, ${swBg} 0% 42%, ${swAccent} 42% 100%)">
                        ${active ? `<span class="palette-check">${iconSvg('check', 14)}</span>` : ''}
                      </span>
                      <span class="palette-name">${escHtml(p.name)}</span>
                    </button>
                  `;
                }).join('')}
              </div>`
            : ''
        }
      </div>
    </section>

    <section class="card menu-card">
      <button type="button" class="menu-row" data-open="categories">
        <span class="menu-ico" style="color:var(--accent)">${iconSvg('grid', 18)}</span>
        <span class="menu-label">分类管理</span>
        ${iconSvg('chevronRight', 16, 'chev')}
      </button>
      <button type="button" class="menu-row" data-open="rules">
        <span class="menu-ico" style="color:#A58EB0">${iconSvg('repeat', 18)}</span>
        <span class="menu-label">定期账单</span>
        <span class="menu-meta">${activeRuleCount} 条生效</span>
        ${iconSvg('chevronRight', 16, 'chev')}
      </button>
      <button type="button" class="menu-row" data-open="budget">
        <span class="menu-ico" style="color:#DE956C">${iconSvg('target', 18)}</span>
        <span class="menu-label">预算管理</span>
        <span class="menu-meta">${state.budgets?.monthlyTotal > 0 ? formatCents(state.budgets.monthlyTotal, { decimals: 'auto' }) : '未设置'}</span>
        ${iconSvg('chevronRight', 16, 'chev')}
      </button>
    </section>

    <section class="card menu-card">
      <button type="button" class="menu-row" data-open="import">
        <span class="menu-ico" style="color:#7BA3B8">${iconSvg('upload', 18)}</span>
        <span class="menu-label">导入账单</span>
        <span class="menu-meta">微信 / 支付宝 / 通用</span>
        ${iconSvg('chevronRight', 16, 'chev')}
      </button>
      <button type="button" class="menu-row" data-open="export">
        <span class="menu-ico" style="color:#6FA6A0">${iconSvg('download', 18)}</span>
        <span class="menu-label">导出与备份</span>
        <span class="menu-meta">CSV / Excel / 模板</span>
        ${iconSvg('chevronRight', 16, 'chev')}
      </button>
      <button type="button" class="menu-row" data-open="sync">
        <span class="menu-ico" style="color:#6F9A84">${iconSvg('cloud', 18)}</span>
        <span class="menu-label">云端同步</span>
        <span class="menu-meta">${syncCfg.owner && syncCfg.token ? (syncSt.state === 'ok' ? '已连接' : syncSt.message || '已配置') : '未配置'}</span>
        ${iconSvg('chevronRight', 16, 'chev')}
      </button>
    </section>

    <section class="card menu-card">
      <button type="button" class="menu-row" data-open="trash">
        <span class="menu-ico" style="color:#8F9E99">${iconSvg('archive', 18)}</span>
        <span class="menu-label">最近删除</span>
        <span class="menu-meta">${trashCount > 0 ? `${trashCount} 笔可恢复` : '空'}</span>
        ${iconSvg('chevronRight', 16, 'chev')}
      </button>
      <button type="button" class="menu-row" data-clear-all>
        <span class="menu-ico" style="color:var(--danger)">${iconSvg('trash', 18)}</span>
        <span class="menu-label danger-text">清空本地数据</span>
        ${iconSvg('chevronRight', 16, 'chev')}
      </button>
    </section>

    <div class="version-footer">
      <span class="version-text num">小记 v${escHtml(version)}</span>
      <button type="button" class="check-update-btn" data-check-update>${iconSvg('refresh', 12)} 检查更新</button>
    </div>
  `;

  container.querySelectorAll('[data-theme]').forEach((b) => {
    b.addEventListener('click', () => {
      const next = b.dataset.theme;
      if ((getState().settings?.theme || 'system') === next) return;
      actions.applyTheme(next);
      commit((s) => {
        s.settings.theme = next;
        s.settings.updatedAt = Date.now();
      }, { sync: false });
    });
  });

  container.querySelector('[data-toggle-palette]')?.addEventListener('click', () => {
    paletteExpanded = !paletteExpanded;
    renderSettings(container, getState(), actions);
  });

  container.querySelectorAll('[data-palette]').forEach((b) => {
    b.addEventListener('click', () => {
      const next = b.dataset.palette;
      if ((getState().settings?.palette || DEFAULT_PALETTE) === next) return;
      actions.applyTheme(undefined, next);
      commit((s) => {
        s.settings.palette = next;
        s.settings.updatedAt = Date.now();
      }, { sync: false });
    });
  });

  const guarded = (fn) => () => {
    if (isOverlayTransitioning()) return;
    fn();
  };
  container.querySelector('[data-open="categories"]').addEventListener('click', guarded(openCategoriesSheet));
  container.querySelector('[data-open="rules"]').addEventListener('click', guarded(openRulesSheet));
  container.querySelector('[data-open="budget"]').addEventListener('click', guarded(openBudgetSheet));
  container.querySelector('[data-open="import"]').addEventListener('click', guarded(openImportSheet));
  container.querySelector('[data-open="export"]').addEventListener('click', guarded(openExportSheet));
  container.querySelector('[data-open="sync"]').addEventListener('click', guarded(openSyncSheet));
  container.querySelector('[data-open="trash"]').addEventListener('click', guarded(openTrashSheet));

  container.querySelector('[data-clear-all]').addEventListener('click', async () => {
    if (isOverlayTransitioning()) return;
    const ok = await confirmDialog({
      title: '清空所有本地数据？',
      message: '清空前会自动在本地保留一份临时快照，但仍建议先导出 JSON 备份。此操作不会删除云端仓库文件。',
      confirmText: '确认清空',
    });
    if (!ok) return;
    clearAllLocalData();
    showToast('已清空本地数据', { tone: 'ok' });
  });

  container.querySelector('[data-check-update]').addEventListener('click', async () => {
    if (!navigator.onLine) {
      showToast('当前离线，请联网后再检查更新', { tone: 'warn' });
      return;
    }
    showToast('正在检查并拉取最新版本...', { duration: 3000 });
    try {
      const probe = await fetch(`./src/version.js?t=${Date.now()}`, { cache: 'no-store' });
      if (!probe.ok) {
        throw new Error(`HTTP ${probe.status}`);
      }
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      }
    } catch {
      showToast('无法连接更新源，已保留本地缓存', { tone: 'error' });
      return;
    }
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('_u', String(Date.now()));
    setTimeout(() => window.location.replace(nextUrl.toString()), 300);
  });
}

// =========================
// 1. Sync Config Sheet
// =========================
export function openSyncSheet() {
  const cfg = getSyncConfig();
  const st = getSyncStatus();
  const sheet = openSubView({ title: '云端同步 (GitHub)' });

  function render() {
    const state = getState();
    const last = state.meta.lastSyncedAt
      ? new Date(state.meta.lastSyncedAt).toLocaleString('zh-CN', { hour12: false })
      : '尚未同步';
    sheet.body.innerHTML = `
      <div class="info-box">
        ${iconSvg('lock', 15)}
        <span>数据仅同步至私有仓库 <b>pwa-data</b> 的 <code>xiaoji/xiaoji.json</code>，绝不触碰其他文件。令牌仅存于本机，不会上传。</span>
      </div>
      <div class="form-stack">
        <label class="field">
          <span>GitHub 用户名</span>
          <input type="text" placeholder="例如：mtyzggx" value="${escHtml(cfg.owner)}" data-owner />
        </label>
        <label class="field">
          <span>Fine-grained PAT（仅授权 pwa-data 读写 Contents）</span>
          <input type="password" placeholder="github_pat_..." value="${escHtml(cfg.token)}" data-token />
        </label>
        <div class="sync-meta-row muted-sm">
          <span>最近同步：${escHtml(last)}</span>
          <span>状态：${escHtml(getSyncStatus().message || st.state)}</span>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-primary" data-save-sync>保存并立即同步</button>
          <button type="button" class="btn btn-soft" data-pull-now>立即同步</button>
        </div>
      </div>
    `;

    sheet.body.querySelector('[data-save-sync]').addEventListener('click', async () => {
      if (sheet.overlay.contains(document.activeElement)) document.activeElement.blur();
      const owner = sheet.body.querySelector('[data-owner]').value.trim();
      const token = sheet.body.querySelector('[data-token]').value.trim();
      saveSyncConfig({ owner, token });
      cfg.owner = owner;
      cfg.token = token;
      if (!owner || !token) {
        showToast('已清除同步配置', { tone: 'ok' });
        return;
      }
      showToast('正在同步...', { duration: 1800 });
      const res = await syncNow({ forcePush: false });
      showToast(res.ok ? '云端同步成功' : `同步失败：${getSyncStatus().message}`, { tone: res.ok ? 'ok' : 'error' });
      if (sheet.overlay.isConnected) render();
    });

    sheet.body.querySelector('[data-pull-now]').addEventListener('click', async () => {
      if (sheet.overlay.contains(document.activeElement)) document.activeElement.blur();
      const res = await syncNow({ forcePush: false });
      showToast(res.ok ? '同步完成' : `同步失败：${getSyncStatus().message}`, { tone: res.ok ? 'ok' : 'error' });
      if (sheet.overlay.isConnected) render();
    });
  }
  render();
}

// =========================
// 2. Budget Sheet
// =========================
export function openBudgetSheet() {
  const sheet = openSubView({ title: '预算管理' });
  const monthKey = toMonthKey(todayYMD());

  function render() {
    const state = getState();
    const status = computeBudgetStatus(state.bills, state.categories, state.budgets, monthKey, todayYMD());
    const expTops = getTopCategories(state.categories, 'expense');
    const totalVal = state.budgets?.monthlyTotal > 0 ? centsToPlainYuan(state.budgets.monthlyTotal).replace(/\.00$/, '') : '';

    sheet.body.innerHTML = `
      <div class="form-stack">
        <label class="field">
          <span>月度总预算 (¥)</span>
          <div class="input-with-btn">
            <input type="number" inputmode="decimal" placeholder="例如：3000" value="${escHtml(totalVal)}" data-total />
            <button type="button" class="btn btn-primary btn-sm" data-save-total>保存</button>
          </div>
        </label>
        ${
          status.totalLimit > 0
            ? `<div class="bud-summary-card">
                <div class="bud-row">
                  <span class="muted-sm">本月已用 <b class="num">${formatCents(status.totalSpent)}</b></span>
                  <span class="num ${status.totalOver ? 'warn-text' : ''}">${status.totalOver ? `超支 ${formatCents(status.totalOverAmount)}` : `剩 ${formatCents(status.totalRemaining)}`}</span>
                </div>
                <div class="progress-track"><div class="progress-fill ${status.totalOver ? 'over' : ''}" style="width:${Math.min(100, Math.round(status.totalRatio * 100))}%"></div></div>
                <div class="muted-sm">剩余 ${status.daysLeft} 天 · 日均可用 <span class="num">${formatCents(status.totalDaily)}</span></div>
              </div>`
            : ''
        }

        <div class="sub-head">分类预算（一级自动汇总下属二级）</div>
        <div class="cat-budget-list">
          ${expTops
            .map((top) => {
              const children = getChildCategories(state.categories, 'expense', top.id);
              const topLim = state.budgets?.categories?.[top.id] || 0;
              const topItem = status.categories.find((x) => x.categoryId === top.id);
              return `
                <div class="cb-group">
                  <div class="cb-row">
                    <span class="cat-dot sm" style="background:${top.color}1E;color:${top.color}">${iconSvg(top.icon, 15)}</span>
                    <div class="cb-info">
                      <span class="cb-name">${escHtml(top.name)}</span>
                      ${topItem ? `<span class="num ${topItem.over ? 'warn-text' : 'muted-sm'}">${formatCents(topItem.spent)} / ${formatCents(topItem.limit)}</span>` : ''}
                    </div>
                    <input type="number" inputmode="decimal" class="cb-input num" placeholder="不限" value="${topLim > 0 ? escHtml(centsToPlainYuan(topLim).replace(/\.00$/, '')) : ''}" data-cb="${top.id}" />
                  </div>
                  ${children
                    .map((ch) => {
                      const chLim = state.budgets?.categories?.[ch.id] || 0;
                      return `
                        <div class="cb-row child">
                          <span class="cb-name muted-sm">${escHtml(ch.name)}</span>
                          <input type="number" inputmode="decimal" class="cb-input num" placeholder="不限" value="${chLim > 0 ? escHtml(centsToPlainYuan(chLim).replace(/\.00$/, '')) : ''}" data-cb="${ch.id}" />
                        </div>`;
                    })
                    .join('')}
                </div>
              `;
            })
            .join('')}
        </div>
        <button type="button" class="btn btn-primary" data-save-cats>保存分类预算</button>
      </div>
    `;

    sheet.body.querySelector('[data-save-total]').addEventListener('click', () => {
      const val = sheet.body.querySelector('[data-total]').value;
      const cents = val.trim() ? parseToCents(val) || 0 : 0;
      commit((s) => {
        s.budgets.monthlyTotal = Math.max(0, cents);
        s.budgets.updatedAt = Date.now();
      });
      showToast('总预算已保存', { tone: 'ok' });
      render();
    });

    sheet.body.querySelector('[data-save-cats]').addEventListener('click', () => {
      const next = {};
      sheet.body.querySelectorAll('[data-cb]').forEach((inp) => {
        const val = inp.value.trim();
        if (!val) return;
        const cents = parseToCents(val);
        if (cents && cents > 0) next[inp.dataset.cb] = cents;
      });
      commit((s) => {
        s.budgets.categories = next;
        s.budgets.updatedAt = Date.now();
      });
      showToast('分类预算已保存', { tone: 'ok' });
      render();
    });
  }
  render();
}

// =========================
// 3. Recurring Rules Sheet
// =========================
export function openRulesSheet() {
  const sheet = openSubView({
    title: '定期账单',
    headerRight: `<button type="button" class="icon-btn" data-add-rule aria-label="新增">${iconSvg('plus', 20)}</button>`,
  });

  sheet.headerRightEl.querySelector('[data-add-rule]').addEventListener('click', () => openRuleEditor(null, render));

  function render() {
    const state = getState();
    const today = todayYMD();
    const rules = (state.rules || []).filter((r) => !r.deletedAt);
    const fixedMonthly = rules.reduce((s, r) => s + monthlyEquivalentCents(r), 0);

    sheet.body.innerHTML = `
      <div class="summary-strip">
        <span>每月固定支出估算</span>
        <b class="num">${formatCents(fixedMonthly)}</b>
      </div>
      ${
        rules.length
          ? `<div class="rule-list">
              ${rules
                .map((r) => {
                  const disp = resolveCategoryDisplay(state.categories, r.categoryId);
                  const next = r.status === 'active' ? computeNextOccurrence(r, today) : null;
                  const cycleLbl = r.cycle === 'yearly' ? '按年' : r.cycle === 'quarterly' ? '按季' : '按月';
                  return `
                    <div class="rule-card ${r.status !== 'active' ? 'paused' : ''}">
                      <div class="rule-top">
                        <span class="cat-dot sm" style="background:${disp.color}1E;color:${disp.color}">${iconSvg(disp.icon, 16)}</span>
                        <div class="rule-info">
                          <div class="rule-name">${escHtml(r.name)} <span class="tag">${cycleLbl} · ${r.dayOfMonth}日</span></div>
                          <div class="muted-sm">${r.status === 'active' ? `下次扣费 ${next || '-'}` : '已暂停'} · ${escHtml(disp.fullName)}</div>
                        </div>
                        <div class="rule-amt num">${formatCents(r.amount)}</div>
                      </div>
                      <div class="rule-actions">
                        <button type="button" class="btn btn-soft btn-xs" data-toggle-rule="${r.id}">${r.status === 'active' ? '暂停' : '恢复'}</button>
                        <button type="button" class="btn btn-soft btn-xs" data-edit-rule="${r.id}">编辑</button>
                        <button type="button" class="btn btn-soft btn-xs danger-text" data-del-rule="${r.id}">取消并删除</button>
                      </div>
                    </div>`;
                })
                .join('')}
            </div>`
          : `<div class="empty-block">
              <div class="empty-ico">${iconSvg('repeat', 28)}</div>
              <div class="empty-text">可添加房租、话费、iCloud、视频会员等固定扣费项目</div>
              <button type="button" class="btn btn-primary btn-sm" data-empty-add>新增定期账单</button>
            </div>`
      }
    `;

    sheet.body.querySelector('[data-empty-add]')?.addEventListener('click', () => openRuleEditor(null, render));
    sheet.body.querySelectorAll('[data-edit-rule]').forEach((b) =>
      b.addEventListener('click', () => {
        const rule = getState().rules.find((x) => x.id === b.dataset.editRule);
        if (rule) openRuleEditor(rule, render);
      })
    );
    sheet.body.querySelectorAll('[data-toggle-rule]').forEach((b) =>
      b.addEventListener('click', () => {
        commit((s) => {
          const r = s.rules.find((x) => x.id === b.dataset.toggleRule);
          if (r) {
            r.status = r.status === 'active' ? 'paused' : 'active';
            r.updatedAt = Date.now();
          }
        });
        runRecurringCatchUp();
        render();
      })
    );
    sheet.body.querySelectorAll('[data-del-rule]').forEach((b) =>
      b.addEventListener('click', async () => {
        const rule = getState().rules.find((x) => x.id === b.dataset.delRule);
        if (!rule) return;
        const ok = await confirmDialog({
          title: '取消并删除该定期账单？',
          message: `将停止「${rule.name}」（${formatCents(rule.amount)}）的后续自动入账，已生成的历史账单保留不受影响。`,
          confirmText: '确认删除',
        });
        if (!ok) return;
        commit((s) => {
          const r = s.rules.find((x) => x.id === rule.id);
          if (r) {
            r.deletedAt = Date.now();
            r.updatedAt = Date.now();
            r.status = 'cancelled';
          }
        });
        showToast('已删除定期账单规则', { tone: 'ok' });
        render();
      })
    );
  }
  render();
}

function openRuleEditor(existing, onDone) {
  const state = getState();
  const sheet = openSubView({ title: existing ? '编辑定期账单' : '新增定期账单' });
  const catOptions = (type) =>
    getTopCategories(state.categories, type)
      .map((top) => {
        const kids = getChildCategories(state.categories, type, top.id);
        return (
          `<option value="${top.id}" ${existing?.categoryId === top.id ? 'selected' : ''}>${escHtml(top.name)}</option>` +
          kids
            .map((k) => `<option value="${k.id}" ${existing?.categoryId === k.id ? 'selected' : ''}>　└ ${escHtml(k.name)}</option>`)
            .join('')
        );
      })
      .join('');

  sheet.body.innerHTML = `
    <div class="form-stack">
      <label class="field">
        <span>名称</span>
        <input type="text" placeholder="例如：房租、iCloud+、网易云会员" value="${escHtml(existing?.name || '')}" data-name />
      </label>
      <div class="two-col">
        <label class="field">
          <span>类型</span>
          <select data-type>
            <option value="expense" ${(existing?.type || 'expense') === 'expense' ? 'selected' : ''}>支出</option>
            <option value="income" ${existing?.type === 'income' ? 'selected' : ''}>收入</option>
          </select>
        </label>
        <label class="field">
          <span>金额 (¥)</span>
          <input type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${existing ? escHtml(centsToPlainYuan(existing.amount)) : ''}" data-amt />
        </label>
      </div>
      <label class="field">
        <span>分类</span>
        <select data-cat>${catOptions(existing?.type || 'expense')}</select>
      </label>
      <div class="two-col">
        <label class="field">
          <span>周期</span>
          <select data-cycle>
            <option value="monthly" ${(existing?.cycle || 'monthly') === 'monthly' ? 'selected' : ''}>按月</option>
            <option value="quarterly" ${existing?.cycle === 'quarterly' ? 'selected' : ''}>按季</option>
            <option value="yearly" ${existing?.cycle === 'yearly' ? 'selected' : ''}>按年</option>
          </select>
        </label>
        <label class="field">
          <span>每月扣费日 (1-31)</span>
          <input type="number" min="1" max="31" value="${existing?.dayOfMonth || 1}" data-day />
        </label>
      </div>
      <label class="field">
        <span>开始日期</span>
        <input type="date" value="${escHtml(existing?.startDate || todayYMD())}" data-start />
      </label>
      <label class="field">
        <span>备注（选填）</span>
        <input type="text" placeholder="如：自动续费" value="${escHtml(existing?.note || '')}" data-note />
      </label>
      <button type="button" class="btn btn-primary" data-save>保存规则</button>
    </div>
  `;

  sheet.body.querySelector('[data-type]').addEventListener('change', (e) => {
    sheet.body.querySelector('[data-cat]').innerHTML = catOptions(e.target.value);
  });

  const amtEl = sheet.body.querySelector('[data-amt]');
  let lastAmt = amtEl.value;
  amtEl.addEventListener('input', () => {
    let v = amtEl.value.replace(/[。．，,]/g, '.').replace(/[^\d.]/g, '');
    if (/^\d*(\.\d{0,2})?$/.test(v)) lastAmt = v;
    else v = lastAmt;
    if (amtEl.value !== v) amtEl.value = v;
  });
  amtEl.addEventListener('blur', () => {
    const c = parseToCents(amtEl.value);
    if (c && c > 0) amtEl.value = centsToPlainYuan(c);
  });

  sheet.body.querySelector('[data-save]').addEventListener('click', () => {
    const name = sheet.body.querySelector('[data-name]').value.trim();
    const type = sheet.body.querySelector('[data-type]').value;
    const cents = parseToCents(sheet.body.querySelector('[data-amt]').value);
    const categoryId = sheet.body.querySelector('[data-cat]').value;
    const cycle = sheet.body.querySelector('[data-cycle]').value;
    const dayOfMonth = Math.min(31, Math.max(1, parseInt(sheet.body.querySelector('[data-day]').value, 10) || 1));
    const startDate = sheet.body.querySelector('[data-start]').value || todayYMD();
    const note = sheet.body.querySelector('[data-note]').value.trim();

    if (!name) return showToast('请填写名称', { tone: 'warn' });
    if (cents === null || cents <= 0) return showToast('请填写有效金额', { tone: 'warn' });

    const now = Date.now();
    commit((s) => {
      if (existing) {
        const r = s.rules.find((x) => x.id === existing.id);
        if (r) Object.assign(r, { name, type, amount: cents, categoryId, cycle, dayOfMonth, startDate, note, updatedAt: now });
      } else {
        s.rules.push({
          id: uid('r'),
          name,
          type,
          amount: cents,
          categoryId,
          cycle,
          dayOfMonth,
          startDate,
          note,
          status: 'active',
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        });
      }
    });
    const added = runRecurringCatchUp();
    if (onDone) onDone();
    sheet.close();
    showToast(added.length ? `已保存，并自动补记 ${added.length} 笔到期账单` : '已保存定期账单', { tone: 'ok' });
  });
}

// =========================
// 4. Two-level Categories + icon picker
// =========================
function openCategoriesSheet() {
  let type = 'expense';
  const expanded = new Set(); // Default: all collapsed, showing only L1 categories
  const sheet = openSubView({
    title: '分类管理',
    headerRight: `<button type="button" class="icon-btn" data-add-cat aria-label="新增一级分类">${iconSvg('plus', 20)}</button>`,
  });

  sheet.headerRightEl.querySelector('[data-add-cat]').addEventListener('click', () => {
    openCategoryEditor(type, null, null, render);
  });

  function render() {
    const state = getState();
    const tops = getTopCategories(state.categories, type, true);
    const catBudgets = state.budgets?.categories || {};
    const topsWithKids = tops
      .map((top) => ({ top, kids: getChildCategories(state.categories, type, top.id, true) }))
      .filter((item) => item.kids.length > 0);
    const allExpanded = topsWithKids.length > 0 && topsWithKids.every((item) => expanded.has(item.top.id));

    sheet.body.innerHTML = `
      <div class="add-type-bar">
        <button type="button" class="seg-btn ${type === 'expense' ? 'active' : ''}" data-ct="expense">支出分类</button>
        <button type="button" class="seg-btn ${type === 'income' ? 'active' : ''}" data-ct="income">收入分类</button>
      </div>
      <div class="cat-toolbar">
        <span class="cat-toolbar-hint num">${tops.length} 个一级分类</span>
        ${
          topsWithKids.length > 0
            ? `<button type="button" class="cat-toggle-all" data-toggle-all>${allExpanded ? '全部收起' : '全部展开'}</button>`
            : ''
        }
      </div>
      <div class="cat-mgr-list">
        ${tops
          .map((top) => {
            const kids = getChildCategories(state.categories, type, top.id, true);
            const hasKids = kids.length > 0;
            const isOpen = hasKids && expanded.has(top.id);
            const hasBudget =
              type === 'expense' &&
              (Number(catBudgets[top.id]) > 0 || kids.some((k) => Number(catBudgets[k.id]) > 0));
            const typeLabel = type === 'expense' ? '支出' : '收入';

            return `
              <div class="cat-mgr-group ${top.archived ? 'archived' : ''}">
                <div class="cat-mgr-row">
                  ${
                    hasKids
                      ? `<button type="button" class="cat-mgr-toggle" data-toggle="${top.id}" aria-expanded="${isOpen ? 'true' : 'false'}">`
                      : `<div class="cat-mgr-toggle cat-mgr-toggle-static">`
                  }
                    <span class="cat-dot sm" style="background:${top.color}1E;color:${top.color}">${iconSvg(top.icon, 16)}</span>
                    <span class="cat-mgr-meta">
                      <span class="cat-mgr-name">
                        <span>${escHtml(top.name)}</span>
                        ${top.archived ? '<span class="tag">已归档</span>' : ''}
                        ${hasKids ? `<span class="kid-count num">${kids.length}</span>` : ''}
                      </span>
                      <span class="cat-mgr-sub">
                        <span>${typeLabel}</span>
                        ${hasBudget ? '<span class="tag">有预算</span>' : ''}
                      </span>
                    </span>
                    ${hasKids ? iconSvg('chevronRight', 15, `cat-chev ${isOpen ? 'open' : ''}`) : ''}
                  ${hasKids ? `</button>` : `</div>`}
                  <button type="button" class="icon-btn xs" data-add-sub="${top.id}" title="添加二级">${iconSvg('plus', 15)}</button>
                  <button type="button" class="icon-btn xs" data-edit-cat="${top.id}" title="编辑">${iconSvg('edit', 15)}</button>
                  <button type="button" class="icon-btn xs danger-text" data-del-cat="${top.id}" title="删除">${iconSvg('trash', 15)}</button>
                </div>
                ${
                  isOpen
                    ? `<div class="cat-mgr-kids">
                        ${kids
                          .map(
                            (k) => `
                            <div class="cat-mgr-kid ${k.archived ? 'archived' : ''}">
                              <span class="kid-ico" style="color:${k.color}">${iconSvg(k.icon, 14)}</span>
                              <span class="kid-name">${escHtml(k.name)} ${k.archived ? '<span class="tag">已归档</span>' : ''} ${type === 'expense' && Number(catBudgets[k.id]) > 0 ? '<span class="tag">有预算</span>' : ''}</span>
                              <button type="button" class="icon-btn xs" data-edit-cat="${k.id}">${iconSvg('edit', 13)}</button>
                              <button type="button" class="icon-btn xs danger-text" data-del-cat="${k.id}">${iconSvg('trash', 13)}</button>
                            </div>`
                          )
                          .join('')}
                      </div>`
                    : ''
                }
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    sheet.body.querySelectorAll('[data-ct]').forEach((b) =>
      b.addEventListener('click', () => {
        type = b.dataset.ct;
        render();
      })
    );
    sheet.body.querySelector('[data-toggle-all]')?.addEventListener('click', () => {
      if (allExpanded) {
        topsWithKids.forEach((item) => expanded.delete(item.top.id));
      } else {
        topsWithKids.forEach((item) => expanded.add(item.top.id));
      }
      render();
    });
    sheet.body.querySelectorAll('[data-toggle]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.toggle;
        if (expanded.has(id)) expanded.delete(id);
        else expanded.add(id);
        render();
      })
    );
    sheet.body.querySelectorAll('[data-add-sub]').forEach((b) =>
      b.addEventListener('click', () => {
        const parentId = b.dataset.addSub;
        openCategoryEditor(type, null, parentId, () => {
          expanded.add(parentId);
          render();
        });
      })
    );
    sheet.body.querySelectorAll('[data-edit-cat]').forEach((b) =>
      b.addEventListener('click', () => {
        const cat = getState().categories[type].find((c) => c.id === b.dataset.editCat);
        if (cat) {
          openCategoryEditor(type, cat, cat.parentId, () => {
            if (cat.parentId) expanded.add(cat.parentId);
            render();
          });
        }
      })
    );
    sheet.body.querySelectorAll('[data-del-cat]').forEach((b) =>
      b.addEventListener('click', async () => {
        const id = b.dataset.delCat;
        const s = getState();
        const cat = s.categories[type].find((c) => c.id === id);
        if (!cat) return;
        const childIds = s.categories[type].filter((c) => !c.deletedAt && c.parentId === id).map((c) => c.id);
        const family = new Set([id, ...childIds]);
        const refCount = s.bills.filter((bill) => family.has(bill.categoryId)).length;

        if (refCount > 0) {
          const ok = await confirmDialog({
            title: `归档「${cat.name}」？`,
            message: `该分类下关联了 ${refCount} 笔历史账单。为保护历史数据不丢失，将设为「已归档」（不再出现在记账面板，但历史统计完整保留）。`,
            confirmText: '确认归档',
          });
          if (!ok) return;
          commit((st) => {
            const target = st.categories[type].find((c) => c.id === id);
            if (target) {
              target.archived = true;
              target.updatedAt = Date.now();
            }
          });
          showToast('已安全归档分类', { tone: 'ok' });
        } else {
          const ok = await confirmDialog({
            title: `删除分类「${cat.name}」？`,
            message: childIds.length ? `其下 ${childIds.length} 个未使用的二级分类也会一并删除。` : '确定删除该分类吗？',
            confirmText: '确认删除',
          });
          if (!ok) return;
          commit((st) => {
            const now = Date.now();
            for (const c of st.categories[type]) {
              if (family.has(c.id)) {
                c.deletedAt = now;
                c.updatedAt = now;
              }
            }
          });
          showToast('已删除分类', { tone: 'ok' });
        }
        if (cat.parentId) expanded.add(cat.parentId);
        render();
      })
    );
  }
  render();
}

function openCategoryEditor(type, existing, parentId, onDone) {
  let name = existing?.name || '';
  let icon = existing?.icon || 'tag';
  let color = existing?.color || CATEGORY_COLORS[0];
  let selGroup = '全部';
  let query = '';
  const sheet = openSubView({
    title: existing ? '编辑分类' : parentId ? '新建二级分类' : '新建一级分类',
    className: 'subview-cat-editor',
  });

  sheet.footer.innerHTML = '<button type="button" class="btn btn-primary" data-save>保存分类</button>';
  sheet.footer.querySelector('[data-save]').addEventListener('click', () => {
    const trimmed = name.trim();
    if (!trimmed) return showToast('请输入分类名称', { tone: 'warn' });
    const now = Date.now();
    commit((s) => {
      if (existing) {
        const target = s.categories[type].find((c) => c.id === existing.id);
        if (target) Object.assign(target, { name: trimmed, icon, color, archived: false, updatedAt: now });
      } else {
        s.categories[type].push({
          id: uid(type === 'expense' ? 'exp' : 'inc'),
          name: trimmed,
          icon,
          color,
          parentId: parentId || null,
          sort: 500,
          archived: false,
          updatedAt: now,
          deletedAt: null,
        });
      }
    });
    if (onDone) onDone();
    sheet.close();
    showToast('分类已保存', { tone: 'ok' });
  });

  function render() {
    const prevIconScroll = sheet.body.querySelector('.cat-icon-scroll')?.scrollTop || 0;
    const prevGroupScroll = sheet.body.querySelector('.icon-groups')?.scrollLeft || 0;
    const icons = searchIcons(selGroup, query);
    sheet.body.innerHTML = `
      <div class="cat-editor">
        <div class="cat-editor-head">
          <div class="cat-preview">
            <span class="cat-dot lg" style="background:${color};color:#fff">${iconSvg(icon, 24)}</span>
            <input type="text" class="cat-name-input" placeholder="输入分类名称" value="${escHtml(name)}" maxlength="12" data-name />
          </div>
          <div class="color-row">
            ${CATEGORY_COLORS.map(
              (c) => `<button type="button" class="color-dot ${c === color ? 'active' : ''}" style="background:${c}" data-color="${c}"></button>`
            ).join('')}
          </div>
          <div class="icon-search-wrap">
            ${iconSvg('search', 15)}
            <input type="search" placeholder="搜索图标（如：咖啡、地铁、房租）" value="${escHtml(query)}" data-iq />
          </div>
          <div class="icon-groups">
            ${ICON_GROUPS.map(
              (g) => `<button type="button" class="chip sm ${g === selGroup ? 'active' : ''}" data-ig="${g}">${g}</button>`
            ).join('')}
          </div>
        </div>
        <div class="cat-icon-scroll">
          ${
            icons.length === 0
              ? '<div class="icon-empty">没有匹配的图标</div>'
              : `<div class="icon-grid">
                  ${icons
                    .map(
                      (n) => `<button type="button" class="icon-pick ${n === icon ? 'active' : ''}" style="${n === icon ? `border-color:${color};color:${color}` : ''}" data-ico="${n}">${iconSvg(n, 20)}</button>`
                    )
                    .join('')}
                </div>`
          }
        </div>
      </div>
    `;

    const nextIconScroll = sheet.body.querySelector('.cat-icon-scroll');
    if (nextIconScroll && prevIconScroll) nextIconScroll.scrollTop = prevIconScroll;
    const nextGroups = sheet.body.querySelector('.icon-groups');
    if (nextGroups && prevGroupScroll) nextGroups.scrollLeft = prevGroupScroll;

    sheet.body.querySelector('[data-name]').addEventListener('input', (e) => (name = e.target.value));
    sheet.body.querySelectorAll('[data-color]').forEach((b) =>
      b.addEventListener('click', () => {
        color = b.dataset.color;
        render();
      })
    );
    const iq = sheet.body.querySelector('[data-iq]');
    iq.addEventListener('input', () => {
      query = iq.value;
      const pos = iq.selectionStart;
      render();
      const next = sheet.body.querySelector('[data-iq]');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });
    sheet.body.querySelectorAll('[data-ig]').forEach((b) =>
      b.addEventListener('click', () => {
        selGroup = b.dataset.ig;
        render();
      })
    );
    sheet.body.querySelectorAll('[data-ico]').forEach((b) =>
      b.addEventListener('click', () => {
        icon = b.dataset.ico;
        render();
      })
    );
  }
  render();
}

// =========================
// 5. Import Sheet
// =========================
function openImportSheet() {
  const sheet = openSubView({ title: '导入账单' });
  let parsed = null;
  let lastBatchId = null;

  function render() {
    const state = getState();
    if (!parsed) {
      sheet.footer.innerHTML = '';
      sheet.body.innerHTML = `
        <div class="info-box">
          ${iconSvg('info', 15)}
          <span>自动识别 <b>微信账单</b>、<b>支付宝账单 (GBK)</b>、<b>钱迹 / 鲨鱼 / 一木</b>、通用 CSV / Excel 及 <b>小记 JSON 备份</b>。</span>
        </div>
        <label class="drop-zone">
          ${iconSvg('upload', 30)}
          <span class="drop-title">选择账单文件</span>
          <span class="muted-sm">支持 .csv / .xlsx / .xls / .json</span>
          <input type="file" accept=".csv,.xlsx,.xls,.json,.txt" class="hidden-file" data-file />
        </label>
      `;
      sheet.body.querySelector('[data-file]').addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try {
          parsed = await parseImportFile(f, state.categories, state.bills);
          if (parsed.kind === 'backup') {
            const ok = await confirmDialog({
              title: '恢复小记完整备份？',
              message: `将从备份恢复 ${parsed.backupPayload.bills.length} 笔账单及分类、定期规则与预算配置。恢复前会自动保存本地快照。`,
              confirmText: '确认恢复',
            });
            if (ok) {
              restoreFullBackup(parsed.backupPayload);
              sheet.close();
              showToast('备份已恢复', { tone: 'ok' });
            } else {
              parsed = null;
              render();
            }
            return;
          }
          render();
        } catch (err) {
          showToast(err?.message || '解析失败', { tone: 'error' });
        }
      });
      return;
    }

    const selCount = parsed.items.filter((i) => i.selected).length;
    const dupCount = parsed.items.filter((i) => i.duplicate).length;
    const neuCount = parsed.items.filter((i) => i.isNeutral).length;

    const catSelectOptions = (type, currentId) =>
      getTopCategories(state.categories, type)
        .map((t) => {
          const kids = getChildCategories(state.categories, type, t.id);
          return (
            `<option value="${t.id}" ${t.id === currentId ? 'selected' : ''}>${escHtml(t.name)}</option>` +
            kids.map((k) => `<option value="${k.id}" ${k.id === currentId ? 'selected' : ''}>${escHtml(t.name)}·${escHtml(k.name)}</option>`).join('')
          );
        })
        .join('');

    sheet.body.innerHTML = `
      <div class="summary-strip">
        <span>识别：<b>${escHtml(parsed.platform)}</b> (${escHtml(parsed.encoding || '')})</span>
        <span class="num">已选 <b>${selCount}</b> / ${parsed.items.length}</span>
      </div>
      <div class="muted-sm mb-8">重复 ${dupCount} 笔、不计收支/关闭 ${neuCount} 笔已默认取消勾选。</div>
      <div class="imp-list">
        ${parsed.items
          .slice(0, 120)
          .map(
            (it) => `
            <div class="imp-row ${it.selected ? '' : 'muted'}">
              <input type="checkbox" ${it.selected ? 'checked' : ''} data-chk="${it.id}" />
              <div class="imp-info">
                <div class="imp-top">
                  <span class="num">${escHtml(it.date)}</span>
                  <span class="num ${it.type}">${it.type === 'income' ? '+' : '-'}${formatCents(it.amount)}</span>
                </div>
                <div class="imp-note">${escHtml(it.note || it.rawCat || '-')} ${it.duplicate ? '<span class="tag">重复</span>' : ''} ${it.isNeutral ? '<span class="tag">中性</span>' : ''}</div>
                <select class="imp-cat" data-cat="${it.id}">${catSelectOptions(it.type, it.categoryId)}</select>
              </div>
            </div>`
          )
          .join('')}
      </div>
    `;
    sheet.footer.innerHTML = `
      <div class="btn-row">
        <button type="button" class="btn btn-soft" data-reset>重新选择</button>
        <button type="button" class="btn btn-primary" data-do-import>确认导入 ${selCount} 笔</button>
      </div>
    `;

    sheet.body.querySelectorAll('[data-chk]').forEach((cb) =>
      cb.addEventListener('change', () => {
        const it = parsed.items.find((x) => x.id === cb.dataset.chk);
        if (it) it.selected = cb.checked;
        render();
      })
    );
    sheet.body.querySelectorAll('[data-cat]').forEach((sel) =>
      sel.addEventListener('change', () => {
        const it = parsed.items.find((x) => x.id === sel.dataset.cat);
        if (it) it.categoryId = sel.value;
      })
    );
    sheet.footer.querySelector('[data-reset]').addEventListener('click', () => {
      parsed = null;
      render();
    });
    sheet.footer.querySelector('[data-do-import]').addEventListener('click', () => {
      const toAdd = parsed.items.filter((i) => i.selected);
      if (!toAdd.length) return showToast('请至少勾选一笔', { tone: 'warn' });
      lastBatchId = uid('batch');
      addBillsBatch(
        toAdd.map((i) => ({
          type: i.type,
          amount: i.amount,
          ...(i.reimbursedAmount > 0 ? { reimbursedAmount: i.reimbursedAmount } : {}),
          categoryId: i.categoryId,
          date: i.date,
          time: i.time,
          note: i.note,
          fingerprint: i.fingerprint,
          importBatchId: lastBatchId,
        }))
      );
      sheet.close();
      showToast(`已导入 ${toAdd.length} 笔账单`, {
        actionLabel: '撤销本批',
        onAction: async () => {
          const ok = await confirmDialog({
            title: '撤销整批导入？',
            message: `将把刚才导入的 ${toAdd.length} 笔账单移至「最近删除」。`,
            confirmText: '确认撤销',
          });
          if (ok) {
            const c = undoImportBatch(lastBatchId);
            showToast(`已撤销 ${c} 笔`, { tone: 'ok' });
          }
        },
        duration: 6000,
      });
    });
  }
  render();
}

// =========================
// 6. Export Sheet
// =========================
function openExportSheet() {
  const sheet = openSubView({ title: '导出与备份' });
  let fromDate = '';
  let toDate = '';
  sheet.body.innerHTML = `
    <div class="form-stack">
      <div class="two-col">
        <label class="field">
          <span>起始日期（留空为全部）</span>
          <input type="date" data-from />
        </label>
        <label class="field">
          <span>结束日期（留空为全部）</span>
          <input type="date" data-to />
        </label>
      </div>
      <div class="sub-head">通用导出</div>
      <button type="button" class="exp-btn" data-exp="csv-standard">${iconSvg('download', 17)} <span>通用标准 CSV（UTF-8 with BOM）</span></button>
      <button type="button" class="exp-btn" data-exp="xlsx">${iconSvg('download', 17)} <span>Excel 工作表 (.xlsx)</span></button>
      <div class="sub-head">主流记账平台兼容模板</div>
      <button type="button" class="exp-btn" data-exp="csv-qianji">${iconSvg('download', 17)} <span>${EXPORT_TEMPLATES.qianji.label}</span></button>
      <button type="button" class="exp-btn" data-exp="csv-shayu">${iconSvg('download', 17)} <span>${EXPORT_TEMPLATES.shayu.label}</span></button>
      <button type="button" class="exp-btn" data-exp="csv-yimu">${iconSvg('download', 17)} <span>${EXPORT_TEMPLATES.yimu.label}</span></button>
      <div class="sub-head">完整无损备份</div>
      <button type="button" class="exp-btn primary" data-exp="json">${iconSvg('archive', 17)} <span>小记完整 JSON 备份（含分类/规则/预算）</span></button>
    </div>
  `;

  sheet.body.querySelector('[data-from]').addEventListener('change', (e) => (fromDate = e.target.value));
  sheet.body.querySelector('[data-to]').addEventListener('change', (e) => (toDate = e.target.value));

  sheet.body.querySelectorAll('[data-exp]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const state = getState();
      const act = btn.dataset.exp;
      if (act === 'json') {
        exportFullJSONBackup();
        showToast('已导出 JSON 备份', { tone: 'ok' });
        return;
      }
      const list = filterBillsByRange(state.bills, fromDate, toDate);
      const suffix = fromDate || toDate ? `${fromDate || 'start'}_${toDate || 'end'}` : 'all';
      if (!list.length) return showToast('所选范围内没有账单', { tone: 'warn' });
      try {
        if (act === 'xlsx') {
          await exportXLSX(list, state.categories, suffix);
        } else {
          exportCSV(list, state.categories, act.replace('csv-', ''), suffix);
        }
        showToast(`已导出 ${list.length} 笔`, { tone: 'ok' });
      } catch (err) {
        showToast(err?.message || '导出失败', { tone: 'error' });
      }
    });
  });
}

// =========================
// 7. Trash (30-day) Sheet
// =========================
function openTrashSheet() {
  const sheet = openSubView({ title: `最近删除（保留 ${TRASH_RETENTION_DAYS} 天）` });

  function render() {
    const state = getState();
    const list = getTrashBills();
    sheet.body.innerHTML = list.length
      ? `
        <div class="summary-strip">
          <span>共 ${list.length} 笔可恢复</span>
          <button type="button" class="link-btn danger-text" data-purge-all>清空回收站</button>
        </div>
        <div class="trash-list">
          ${list
            .map((b) => {
              const disp = resolveCategoryDisplay(state.categories, b.categoryId);
              const leftDays = Math.max(0, Math.ceil((b.deletedAt + TRASH_RETENTION_DAYS * 86400000 - Date.now()) / 86400000));
              return `
                <div class="trash-card">
                  <div class="bill-sum-row">
                    <span class="cat-dot sm" style="background:${disp.color}1E;color:${disp.color}">${iconSvg(disp.icon, 15)}</span>
                    <div class="bill-sum-info">
                      <div class="bill-sum-name">${escHtml(disp.fullName)}</div>
                      <div class="bill-sum-meta">${escHtml(b.date)} · 剩余 ${leftDays} 天</div>
                    </div>
                    ${buildBillAmountHtml(b)}
                  </div>
                  <div class="rule-actions">
                    <button type="button" class="btn btn-soft btn-xs" data-restore="${b.id}">恢复至账本</button>
                    <button type="button" class="btn btn-soft btn-xs danger-text" data-purge="${b.id}">彻底清除</button>
                  </div>
                </div>`;
            })
            .join('')}
        </div>
      `
      : `<div class="empty-block"><div class="empty-ico">${iconSvg('archive', 28)}</div><div class="empty-text">回收站为空</div></div>`;

    sheet.body.querySelectorAll('[data-restore]').forEach((btn) =>
      btn.addEventListener('click', () => {
        restoreBill(btn.dataset.restore);
        showToast('已恢复至账本', { tone: 'ok' });
        render();
      })
    );
    sheet.body.querySelectorAll('[data-purge]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const b = getState().bills.find((x) => x.id === btn.dataset.purge);
        if (!b) return;
        const ok = await confirmDialog({
          title: '彻底清除这笔账单？',
          message: '彻底清除后将无法恢复。',
          summaryHtml: buildBillSummaryHtml(b, getState().categories),
          confirmText: '彻底清除',
        });
        if (!ok) return;
        purgeBill(b.id);
        showToast('已彻底清除', { tone: 'ok' });
        render();
      })
    );
    sheet.body.querySelector('[data-purge-all]')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: '清空回收站？',
        message: `确定彻底清除这 ${list.length} 笔已删除账单吗？操作不可恢复。`,
        confirmText: '确认清空',
      });
      if (!ok) return;
      purgeAllTrash();
      showToast('已清空回收站', { tone: 'ok' });
      render();
    });
  }
  render();
}
