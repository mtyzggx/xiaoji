// Bills list view (grouped by day, search + combined filters + swipe-to-delete with confirm)
// and Calendar view (monthly heat intensity, day detail, quick backfill).
import { iconSvg } from '../icons.js';
import { formatCents, parseToCents, getBillNetCents, getBillReimbursedCents } from '../money.js';
import { resolveCategoryDisplay, getTopCategories, getCategoryFamilyIds } from '../categories.js';
import { softDeleteBill, restoreBill, todayYMD, formatDateWithWeekday } from '../store.js';
import { confirmDialog, buildBillSummaryHtml, buildBillAmountHtml, showToast, escHtml } from './confirm.js';

let viewMode = 'list'; // 'list' | 'calendar'
let calMonth = todayYMD().slice(0, 7);
let selectedCalDate = todayYMD();

let filterState = {
  q: '',
  type: 'all', // all | expense | income | reimbursed
  catId: '',
  fromDate: '',
  toDate: '',
  minYuan: '',
  maxYuan: '',
  showFilters: false,
};

function applyFilters(bills, categories) {
  const q = filterState.q.trim().toLowerCase();
  const minCents = filterState.minYuan !== '' ? parseToCents(filterState.minYuan) : null;
  const maxCents = filterState.maxYuan !== '' ? parseToCents(filterState.maxYuan) : null;

  let catSet = null;
  if (filterState.catId) {
    const type = filterState.type === 'income' ? 'income' : 'expense';
    const isTop =
      (categories.expense || []).some((c) => c.id === filterState.catId && !c.parentId) ||
      (categories.income || []).some((c) => c.id === filterState.catId && !c.parentId);
    if (isTop) {
      const catType = (categories.income || []).some((c) => c.id === filterState.catId) ? 'income' : type;
      catSet = getCategoryFamilyIds(categories, catType, filterState.catId);
    } else {
      catSet = new Set([filterState.catId]);
    }
  }

  return bills.filter((b) => {
    if (b.deletedAt) return false;
    if (filterState.type === 'reimbursed') {
      if (b.type !== 'expense' || getBillReimbursedCents(b) <= 0) return false;
    } else if (filterState.type !== 'all' && b.type !== filterState.type) {
      return false;
    }
    if (catSet && !catSet.has(b.categoryId)) return false;
    if (filterState.fromDate && b.date < filterState.fromDate) return false;
    if (filterState.toDate && b.date > filterState.toDate) return false;
    const compareAmt = filterState.type === 'reimbursed' ? getBillReimbursedCents(b) : getBillNetCents(b);
    if (minCents !== null && compareAmt < minCents) return false;
    if (maxCents !== null && compareAmt > maxCents) return false;
    if (q) {
      const disp = resolveCategoryDisplay(categories, b.categoryId);
      const hay = `${disp.fullName} ${b.note || ''} ${b.date}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function renderBillsView(container, state, actions) {
  const headerHtml = `
    <div class="page-head">
      <h1 class="page-title">明细</h1>
      <div class="seg-mini">
        <button type="button" class="seg-mini-btn ${viewMode === 'list' ? 'active' : ''}" data-mode="list">${iconSvg('list', 15)} 流水</button>
        <button type="button" class="seg-mini-btn ${viewMode === 'calendar' ? 'active' : ''}" data-mode="calendar">${iconSvg('calendar', 15)} 日历</button>
      </div>
    </div>
  `;

  if (viewMode === 'calendar') {
    renderCalendar(container, headerHtml, state, actions);
  } else {
    renderList(container, headerHtml, state, actions);
  }

  container.querySelectorAll('[data-mode]').forEach((b) => {
    b.addEventListener('click', () => {
      viewMode = b.dataset.mode;
      renderBillsView(container, state, actions);
    });
  });
}

function renderList(container, headerHtml, state, actions) {
  const filtered = applyFilters(state.bills, state.categories);
  const sumExp = filtered.filter((b) => b.type === 'expense').reduce((s, b) => s + getBillNetCents(b), 0);
  const sumReimb = filtered.filter((b) => b.type === 'expense').reduce((s, b) => s + getBillReimbursedCents(b), 0);
  const sumInc = filtered.filter((b) => b.type === 'income').reduce((s, b) => s + b.amount, 0);

  // Group by date
  const groups = new Map();
  for (const b of filtered) {
    if (!groups.has(b.date)) groups.set(b.date, []);
    groups.get(b.date).push(b);
  }

  const allExpTops = getTopCategories(state.categories, 'expense');
  const allIncTops = getTopCategories(state.categories, 'income');
  const hasActiveFilter =
    filterState.type !== 'all' ||
    filterState.catId ||
    filterState.fromDate ||
    filterState.toDate ||
    filterState.minYuan !== '' ||
    filterState.maxYuan !== '';

  const groupsHtml = Array.from(groups.entries())
    .map(([date, list]) => {
      const dExp = list.filter((b) => b.type === 'expense').reduce((s, b) => s + getBillNetCents(b), 0);
      const dReimb = list.filter((b) => b.type === 'expense').reduce((s, b) => s + getBillReimbursedCents(b), 0);
      const dInc = list.filter((b) => b.type === 'income').reduce((s, b) => s + b.amount, 0);
      return `
        <section class="card day-card">
          <div class="day-head">
            <span class="day-label num">${escHtml(formatDateWithWeekday(date, { includeRelative: true }))}</span>
            <span class="day-sum num">
              ${dInc > 0 ? `<span class="income">+${formatCents(dInc, { decimals: 'auto' })}</span>` : ''}
              ${dExp > 0 ? `<span>-${formatCents(dExp, { decimals: 'auto' })}</span>` : ''}
              ${dReimb > 0 ? `<span class="reimburse">抵${formatCents(dReimb, { decimals: 'auto' })}</span>` : ''}
              <button type="button" class="day-add-btn" data-backfill="${date}" title="补记该天">${iconSvg('plus', 14)}</button>
            </span>
          </div>
          <div class="bill-list">
            ${list
              .map((b) => {
                const disp = resolveCategoryDisplay(state.categories, b.categoryId);
                return `
                  <div class="swipe-wrap" data-id="${b.id}">
                    <button type="button" class="swipe-del" data-del-bill="${b.id}">删除</button>
                    <button type="button" class="bill-row swipe-front" data-edit-bill="${b.id}">
                      <span class="cat-dot" style="background:${disp.color}1E;color:${disp.color}">${iconSvg(disp.icon, 18)}</span>
                      <div class="bill-info">
                        <div class="bill-title">${escHtml(disp.fullName)}</div>
                        <div class="bill-sub num">${escHtml(b.time || '')}${b.note ? ' · ' + escHtml(b.note) : ''}</div>
                      </div>
                      ${buildBillAmountHtml(b)}
                    </button>
                  </div>
                `;
              })
              .join('')}
          </div>
        </section>
      `;
    })
    .join('');

  container.innerHTML = `
    ${headerHtml}
    <div class="search-bar">
      <div class="search-input-wrap">
        ${iconSvg('search', 16)}
        <input type="search" class="search-input" placeholder="搜索分类、备注或日期" value="${escHtml(filterState.q)}" data-q />
      </div>
      <button type="button" class="icon-btn filter-btn ${hasActiveFilter || filterState.showFilters ? 'active' : ''}" data-toggle-filter aria-label="筛选">
        ${iconSvg('sliders', 18)}
      </button>
    </div>

    ${
      filterState.showFilters
        ? `
      <section class="card filter-panel">
        <div class="filter-row">
          <button type="button" class="chip ${filterState.type === 'all' ? 'active' : ''}" data-ftype="all">全部</button>
          <button type="button" class="chip ${filterState.type === 'expense' ? 'active' : ''}" data-ftype="expense">支出</button>
          <button type="button" class="chip ${filterState.type === 'income' ? 'active' : ''}" data-ftype="income">收入</button>
          <button type="button" class="chip ${filterState.type === 'reimbursed' ? 'active' : ''}" data-ftype="reimbursed">报销/抵扣</button>
          <button type="button" class="link-btn ml-auto" data-clear-filter>重置</button>
        </div>
        <div class="filter-grid">
          <label class="field-sm">
            <span>分类</span>
            <select data-fcat>
              <option value="">全部分类</option>
              <optgroup label="支出">
                ${allExpTops.map((c) => `<option value="${c.id}" ${filterState.catId === c.id ? 'selected' : ''}>${escHtml(c.name)}</option>`).join('')}
              </optgroup>
              <optgroup label="收入">
                ${allIncTops.map((c) => `<option value="${c.id}" ${filterState.catId === c.id ? 'selected' : ''}>${escHtml(c.name)}</option>`).join('')}
              </optgroup>
            </select>
          </label>
          <label class="field-sm">
            <span>起始日期</span>
            <input type="date" value="${escHtml(filterState.fromDate)}" data-ffrom />
          </label>
          <label class="field-sm">
            <span>结束日期</span>
            <input type="date" value="${escHtml(filterState.toDate)}" data-fto />
          </label>
          <label class="field-sm">
            <span>金额区间 (¥)</span>
            <div class="range-pair">
              <input type="number" inputmode="decimal" placeholder="最小" value="${escHtml(filterState.minYuan)}" data-fmin />
              <span>-</span>
              <input type="number" inputmode="decimal" placeholder="最大" value="${escHtml(filterState.maxYuan)}" data-fmax />
            </div>
          </label>
        </div>
      </section>`
        : ''
    }

    <div class="summary-strip">
      <span>共 <b class="num">${filtered.length}</b> 笔</span>
      <span class="num">支 <b>${formatCents(sumExp)}</b>${sumReimb > 0 ? ` · <span class="reimburse">抵 <b>${formatCents(sumReimb)}</b></span>` : ''} · 收 <b class="income">${formatCents(sumInc)}</b></span>
    </div>

    ${
      groupsHtml ||
      `<section class="card empty-block">
        <div class="empty-ico">${iconSvg('search', 28)}</div>
        <div class="empty-text">没有匹配的账单记录</div>
      </section>`
    }
  `;

  // Wire search & filters
  const qInput = container.querySelector('[data-q]');
  qInput.addEventListener('input', () => {
    filterState.q = qInput.value;
    const pos = qInput.selectionStart;
    renderBillsView(container, state, actions);
    const next = container.querySelector('[data-q]');
    if (next) {
      next.focus();
      next.setSelectionRange(pos, pos);
    }
  });

  container.querySelector('[data-toggle-filter]').addEventListener('click', () => {
    filterState.showFilters = !filterState.showFilters;
    renderBillsView(container, state, actions);
  });

  container.querySelectorAll('[data-ftype]').forEach((b) =>
    b.addEventListener('click', () => {
      filterState.type = b.dataset.ftype;
      renderBillsView(container, state, actions);
    })
  );
  container.querySelector('[data-clear-filter]')?.addEventListener('click', () => {
    filterState = { ...filterState, q: '', type: 'all', catId: '', fromDate: '', toDate: '', minYuan: '', maxYuan: '' };
    renderBillsView(container, state, actions);
  });
  container.querySelector('[data-fcat]')?.addEventListener('change', (e) => {
    filterState.catId = e.target.value;
    renderBillsView(container, state, actions);
  });
  container.querySelector('[data-ffrom]')?.addEventListener('change', (e) => {
    filterState.fromDate = e.target.value;
    renderBillsView(container, state, actions);
  });
  container.querySelector('[data-fto]')?.addEventListener('change', (e) => {
    filterState.toDate = e.target.value;
    renderBillsView(container, state, actions);
  });
  container.querySelector('[data-fmin]')?.addEventListener('change', (e) => {
    filterState.minYuan = e.target.value;
    renderBillsView(container, state, actions);
  });
  container.querySelector('[data-fmax]')?.addEventListener('change', (e) => {
    filterState.maxYuan = e.target.value;
    renderBillsView(container, state, actions);
  });

  container.querySelectorAll('[data-backfill]').forEach((b) =>
    b.addEventListener('click', () => actions.openAdd(b.dataset.backfill))
  );

  // Edit bill
  container.querySelectorAll('[data-edit-bill]').forEach((b) =>
    b.addEventListener('click', () => {
      const wrap = b.closest('.swipe-wrap');
      if (wrap && wrap.classList.contains('swiped')) {
        wrap.classList.remove('swiped');
        return;
      }
      const bill = state.bills.find((x) => x.id === b.dataset.editBill);
      if (bill) actions.openEdit(bill);
    })
  );

  // Swipe-to-delete button (STRICTLY requires confirmation dialog)
  container.querySelectorAll('[data-del-bill]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const bill = state.bills.find((x) => x.id === btn.dataset.delBill);
      if (!bill) return;
      const ok = await confirmDialog({
        title: '删除这笔账单？',
        message: '删除后可在「设置 → 最近删除」中 30 天内恢复。',
        summaryHtml: buildBillSummaryHtml(bill, state.categories),
        confirmText: '确认删除',
      });
      if (!ok) {
        btn.closest('.swipe-wrap')?.classList.remove('swiped');
        return;
      }
      softDeleteBill(bill.id);
      showToast('已移至最近删除', {
        actionLabel: '撤销',
        onAction: () => {
          restoreBill(bill.id);
          showToast('已恢复账单', { tone: 'ok' });
        },
      });
    });
  });

  // Gentle touch swipe handling
  let openSwipe = null;
  container.querySelectorAll('.swipe-wrap').forEach((wrap) => {
    let startX = 0;
    let startY = 0;
    wrap.addEventListener(
      'touchstart',
      (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      },
      { passive: true }
    );
    wrap.addEventListener(
      'touchend',
      (e) => {
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) < 38 || Math.abs(dy) > Math.abs(dx)) return;
        if (dx < 0) {
          if (openSwipe && openSwipe !== wrap) openSwipe.classList.remove('swiped');
          wrap.classList.add('swiped');
          openSwipe = wrap;
        } else {
          wrap.classList.remove('swiped');
          if (openSwipe === wrap) openSwipe = null;
        }
      },
      { passive: true }
    );
  });
}

function renderCalendar(container, headerHtml, state, actions) {
  const [y, m] = calMonth.split('-').map(Number);
  const firstDow = new Date(y, m - 1, 1).getDay(); // 0=Sun
  const daysCount = new Date(y, m, 0).getDate();
  const today = todayYMD();

  const dailyExp = new Map();
  const dailyReimb = new Map();
  const dailyInc = new Map();
  let maxExp = 0;
  for (const b of state.bills) {
    if (b.deletedAt || !b.date.startsWith(calMonth)) continue;
    if (b.type === 'expense') {
      const net = getBillNetCents(b);
      const reimb = getBillReimbursedCents(b);
      const v = (dailyExp.get(b.date) || 0) + net;
      dailyExp.set(b.date, v);
      if (reimb > 0) dailyReimb.set(b.date, (dailyReimb.get(b.date) || 0) + reimb);
      if (v > maxExp) maxExp = v;
    } else {
      dailyInc.set(b.date, (dailyInc.get(b.date) || 0) + b.amount);
    }
  }

  let cells = '';
  for (let i = 0; i < firstDow; i++) cells += `<div class="cal-cell empty"></div>`;
  for (let d = 1; d <= daysCount; d++) {
    const ymd = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const eAmt = dailyExp.get(ymd) || 0;
    const rAmt = dailyReimb.get(ymd) || 0;
    const iAmt = dailyInc.get(ymd) || 0;
    const level = eAmt <= 0 ? 0 : maxExp === 0 ? 1 : Math.min(4, Math.ceil((eAmt / maxExp) * 4));
    cells += `
      <button type="button" class="cal-cell lvl-${level} ${ymd === selectedCalDate ? 'selected' : ''} ${ymd === today ? 'today' : ''}" data-cal-day="${ymd}">
        <span class="cal-day num">${d}</span>
        ${eAmt > 0 ? `<span class="cal-amt num">-${formatCents(eAmt, { symbol: false, decimals: eAmt >= 10000 ? 0 : 'auto', comma: false })}</span>` : iAmt > 0 ? `<span class="cal-amt num inc">+${formatCents(iAmt, { symbol: false, decimals: 0, comma: false })}</span>` : rAmt > 0 ? `<span class="cal-amt num reimb">抵${formatCents(rAmt, { symbol: false, decimals: rAmt >= 10000 ? 0 : 'auto', comma: false })}</span>` : `<span class="cal-amt">&nbsp;</span>`}
      </button>
    `;
  }

  const dayBills = state.bills.filter((b) => !b.deletedAt && b.date === selectedCalDate);
  const dExp = dayBills.filter((b) => b.type === 'expense').reduce((s, b) => s + getBillNetCents(b), 0);
  const dReimb = dayBills.filter((b) => b.type === 'expense').reduce((s, b) => s + getBillReimbursedCents(b), 0);
  const dInc = dayBills.filter((b) => b.type === 'income').reduce((s, b) => s + b.amount, 0);

  container.innerHTML = `
    ${headerHtml}
    <section class="card cal-card">
      <div class="month-nav">
        <button type="button" class="icon-btn" data-mnav="-1">${iconSvg('chevronLeft', 18)}</button>
        <span class="month-label num">${y} 年 ${m} 月</span>
        <button type="button" class="icon-btn" data-mnav="1">${iconSvg('chevronRight', 18)}</button>
      </div>
      <div class="cal-wk-row">
        <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
      </div>
      <div class="cal-grid">${cells}</div>
    </section>

    <section class="card section-card">
      <div class="card-head">
        <span class="card-title num">${escHtml(formatDateWithWeekday(selectedCalDate))} <span class="muted-sm">支 ${formatCents(dExp)}${dReimb > 0 ? ` · <span class="reimburse">抵 ${formatCents(dReimb)}</span>` : ''} · 收 ${formatCents(dInc)}</span></span>
        <button type="button" class="btn btn-soft btn-xs" data-backfill="${selectedCalDate}">${iconSvg('plus', 13)} 补记该天</button>
      </div>
      ${
        dayBills.length
          ? `<div class="bill-list">
              ${dayBills
                .map((b) => {
                  const disp = resolveCategoryDisplay(state.categories, b.categoryId);
                  return `
                    <button type="button" class="bill-row" data-edit-bill="${b.id}">
                      <span class="cat-dot" style="background:${disp.color}1E;color:${disp.color}">${iconSvg(disp.icon, 18)}</span>
                      <div class="bill-info">
                        <div class="bill-title">${escHtml(disp.fullName)}</div>
                        <div class="bill-sub num">${escHtml(b.time || '')}${b.note ? ' · ' + escHtml(b.note) : ''}</div>
                      </div>
                      ${buildBillAmountHtml(b)}
                    </button>`;
                })
                .join('')}
            </div>`
          : `<div class="empty-inline">当日暂无账单记录</div>`
      }
    </section>
  `;

  container.querySelectorAll('[data-mnav]').forEach((b) => {
    b.addEventListener('click', () => {
      const delta = parseInt(b.dataset.mnav, 10);
      const dt = new Date(y, m - 1 + delta, 1);
      calMonth = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      selectedCalDate = `${calMonth}-01`;
      renderBillsView(container, state, actions);
    });
  });

  container.querySelectorAll('[data-cal-day]').forEach((b) => {
    b.addEventListener('click', () => {
      selectedCalDate = b.dataset.calDay;
      renderBillsView(container, state, actions);
    });
  });

  container.querySelector('[data-backfill]')?.addEventListener('click', (e) => {
    actions.openAdd(e.currentTarget.dataset.backfill);
  });

  container.querySelectorAll('[data-edit-bill]').forEach((b) => {
    b.addEventListener('click', () => {
      const bill = state.bills.find((x) => x.id === b.dataset.editBill);
      if (bill) actions.openEdit(bill);
    });
  });
}
