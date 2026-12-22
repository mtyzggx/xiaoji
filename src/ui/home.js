// Home / Overview view: monthly summary, budget health card, upcoming recurring bills, recent entries.
import { iconSvg } from '../icons.js';
import { formatCents, getBillNetCents, getBillReimbursedCents } from '../money.js';
import { resolveCategoryDisplay } from '../categories.js';
import { computeBudgetStatus, toMonthKey } from '../budget.js';
import { computeNextOccurrence, monthlyEquivalentCents } from '../recurring.js';
import { todayYMD, formatDateWithWeekday } from '../store.js';
import { escHtml, buildBillAmountHtml } from './confirm.js';

export function renderHome(container, state, syncStatus, actions) {
  const today = todayYMD();
  const monthKey = toMonthKey(today);
  const monthNum = parseInt(monthKey.slice(5, 7), 10);

  const monthBills = state.bills.filter((b) => !b.deletedAt && (b.date || '').startsWith(monthKey));
  const expense = monthBills.filter((b) => b.type === 'expense').reduce((s, b) => s + getBillNetCents(b), 0);
  const reimbursed = monthBills.filter((b) => b.type === 'expense').reduce((s, b) => s + getBillReimbursedCents(b), 0);
  const income = monthBills.filter((b) => b.type === 'income').reduce((s, b) => s + b.amount, 0);
  const balance = income - expense;

  const budget = computeBudgetStatus(state.bills, state.categories, state.budgets, monthKey, today);

  // Upcoming recurring bills (active, next due within 14 days or all sorted)
  const activeRules = (state.rules || []).filter((r) => !r.deletedAt && r.status === 'active');
  const fixedMonthly = activeRules.reduce((s, r) => s + monthlyEquivalentCents(r), 0);
  const upcoming = activeRules
    .map((r) => ({ rule: r, nextDate: computeNextOccurrence(r, today) }))
    .filter((x) => x.nextDate)
    .sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1))
    .slice(0, 3);

  // Recent 6 bills
  const recent = state.bills.filter((b) => !b.deletedAt).slice(0, 6);

  const syncDotCls =
    syncStatus.state === 'ok'
      ? 'dot-ok'
      : syncStatus.state === 'syncing'
      ? 'dot-sync'
      : syncStatus.state === 'error'
      ? 'dot-err'
      : 'dot-idle';

  const budgetPct = budget.totalLimit > 0 ? Math.min(100, Math.round(budget.totalRatio * 100)) : 0;

  container.innerHTML = `
    <div class="page-head">
      <div>
        <div class="page-eyebrow">${monthKey.slice(0, 4)} 年 ${monthNum} 月</div>
        <h1 class="page-title">小记</h1>
      </div>
      <button type="button" class="sync-pill" data-open-sync title="云端同步状态">
        <span class="status-dot ${syncDotCls}"></span>
        <span>${syncStatus.state === 'syncing' ? '同步中' : syncStatus.state === 'ok' ? '已同步' : syncStatus.state === 'error' ? '同步异常' : '本地'}</span>
      </button>
    </div>

    <section class="card hero-card">
      <div class="hero-top">
        <div>
          <div class="hero-label">本月支出</div>
          <div class="hero-amt num">${formatCents(expense)}</div>
        </div>
        ${
          budget.totalOver
            ? `<span class="badge badge-warn">${iconSvg('alertCircle', 13)} 超支 ${formatCents(budget.totalOverAmount)}</span>`
            : budget.totalLimit > 0
            ? `<span class="badge badge-soft">剩余日均 ${formatCents(budget.totalDaily, { decimals: 'auto' })}</span>`
            : ''
        }
      </div>
      <div class="hero-stats">
        <div class="hero-stat">
          <span class="hero-stat-lbl">收入</span>
          <span class="hero-stat-val num income">${formatCents(income)}</span>
        </div>
        <div class="hero-stat-sep"></div>
        <div class="hero-stat">
          <span class="hero-stat-lbl">结余</span>
          <span class="hero-stat-val num">${formatCents(balance, { sign: balance > 0 })}</span>
        </div>
        ${
          reimbursed > 0
            ? `<div class="hero-stat-sep"></div>
               <div class="hero-stat">
                 <span class="hero-stat-lbl">报销/抵扣</span>
                 <span class="hero-stat-val num reimburse">${formatCents(reimbursed)}</span>
               </div>`
            : ''
        }
      </div>
    </section>

    <section class="card section-card">
      <div class="card-head">
        <span class="card-title">月度预算</span>
        <button type="button" class="link-btn" data-open-budget>${budget.totalLimit > 0 ? '管理' : '去设置'} ${iconSvg('chevronRight', 15)}</button>
      </div>
      ${
        budget.totalLimit > 0
          ? `
            <div class="bud-row">
              <span class="muted-sm">已用 <b class="num">${formatCents(budget.totalSpent)}</b> / <span class="num">${formatCents(budget.totalLimit)}</span></span>
              <span class="num ${budget.totalOver ? 'warn-text' : 'muted-sm'}">${Math.round(budget.totalRatio * 100)}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${budget.totalOver ? 'over' : budget.totalRatio > 0.85 ? 'near' : ''}" style="width:${budgetPct}%"></div>
            </div>
            <div class="bud-foot muted-sm">
              ${
                budget.totalOver
                  ? `<span class="warn-text">总预算已超支 ${formatCents(budget.totalOverAmount)}</span>`
                  : `剩余 <span class="num">${formatCents(budget.totalRemaining)}</span> · 还剩 ${budget.daysLeft} 天`
              }
            </div>
            ${
              budget.categories.filter((c) => c.over).length > 0
                ? `<div class="over-tags">
                    ${budget.categories
                      .filter((c) => c.over)
                      .map((c) => `<span class="badge badge-warn">${escHtml(c.shortName)} 超支 ${formatCents(c.overAmount)}</span>`)
                      .join('')}
                  </div>`
                : ''
            }
          `
          : `<div class="empty-inline">设置月度总预算与分类预算，温柔守护每月开销</div>`
      }
    </section>

    ${
      activeRules.length > 0
        ? `
      <section class="card section-card">
        <div class="card-head">
          <span class="card-title">定期账单 · 约 <span class="num">${formatCents(fixedMonthly)}</span>/月</span>
          <button type="button" class="link-btn" data-open-rules>管理 ${iconSvg('chevronRight', 15)}</button>
        </div>
        <div class="mini-list">
          ${upcoming
            .map(({ rule, nextDate }) => {
              const disp = resolveCategoryDisplay(state.categories, rule.categoryId);
              return `
                <div class="mini-row">
                  <span class="cat-dot sm" style="background:${disp.color}1E;color:${disp.color}">${iconSvg(disp.icon, 15)}</span>
                  <div class="mini-info">
                    <div class="mini-name">${escHtml(rule.name)}</div>
                    <div class="mini-sub num">下次扣费 ${escHtml(nextDate)}</div>
                  </div>
                  <div class="mini-amt num">${formatCents(rule.amount)}</div>
                </div>`;
            })
            .join('')}
        </div>
      </section>`
        : ''
    }

    <section class="card section-card">
      <div class="card-head">
        <span class="card-title">最近账单</span>
        <button type="button" class="link-btn" data-goto-bills>全部流水 ${iconSvg('chevronRight', 15)}</button>
      </div>
      ${
        recent.length > 0
          ? `<div class="bill-list">
              ${recent
                .map((b) => {
                  const disp = resolveCategoryDisplay(state.categories, b.categoryId);
                  return `
                    <button type="button" class="bill-row" data-edit-bill="${b.id}">
                      <span class="cat-dot" style="background:${disp.color}1E;color:${disp.color}">${iconSvg(disp.icon, 18)}</span>
                      <div class="bill-info">
                        <div class="bill-title">${escHtml(disp.fullName)}</div>
                        <div class="bill-sub num">${escHtml(formatDateWithWeekday(b.date))} ${escHtml(b.time || '')}${b.note ? ' · ' + escHtml(b.note) : ''}</div>
                      </div>
                      ${buildBillAmountHtml(b)}
                    </button>`;
                })
                .join('')}
            </div>`
          : `<div class="empty-block">
              <div class="empty-ico">${iconSvg('receipt', 32)}</div>
              <div class="empty-text">还没有账单记录</div>
              <button type="button" class="btn btn-primary btn-sm" data-quick-add>记下第一笔</button>
            </div>`
      }
    </section>
  `;

  container.querySelector('[data-open-sync]')?.addEventListener('click', actions.openSync);
  container.querySelector('[data-open-budget]')?.addEventListener('click', actions.openBudget);
  container.querySelector('[data-open-rules]')?.addEventListener('click', actions.openRules);
  container.querySelector('[data-goto-bills]')?.addEventListener('click', () => actions.switchTab('bills'));
  container.querySelector('[data-quick-add]')?.addEventListener('click', () => actions.openAdd());
  container.querySelectorAll('[data-edit-bill]').forEach((el) => {
    el.addEventListener('click', () => {
      const b = state.bills.find((x) => x.id === el.dataset.editBill);
      if (b) actions.openEdit(b);
    });
  });
}
