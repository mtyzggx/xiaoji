// Statistics view: Month/Year toggle, Expense/Income toggle, SVG Donut Chart,
// L1 -> L2 expandable category ranking, and SVG trend bar chart.
import { iconSvg } from '../icons.js';
import { formatCents, getBillNetCents, getBillReimbursedCents } from '../money.js';
import { resolveCategoryDisplay } from '../categories.js';
import { todayYMD } from '../store.js';
import { escHtml } from './confirm.js';

let periodMode = 'month'; // 'month' | 'year'
let statType = 'expense'; // 'expense' | 'income'
let cursor = todayYMD().slice(0, 7); // YYYY-MM or YYYY
let expandedParents = new Set();

function shiftCursor(delta) {
  if (periodMode === 'year') {
    const y = parseInt(cursor.slice(0, 4), 10) + delta;
    cursor = String(y);
  } else {
    const [y, m] = cursor.slice(0, 7).split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    cursor = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
}

function buildDonutSvg(items, total) {
  if (!total || !items.length) {
    return `<svg viewBox="0 0 180 180" class="donut-svg"><circle cx="90" cy="90" r="64" fill="none" stroke="var(--line-strong)" stroke-width="22"/></svg>`;
  }
  const r = 64;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const segs = items
    .slice(0, 8)
    .map((it) => {
      const frac = it.amount / total;
      const len = Math.max(0, frac * circ);
      const svg = `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${it.color}" stroke-width="22" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 90 90)"/>`;
      offset += len;
      return svg;
    })
    .join('');
  return `
    <svg viewBox="0 0 180 180" class="donut-svg">
      <circle cx="90" cy="90" r="${r}" fill="none" stroke="var(--line)" stroke-width="22"/>
      ${segs}
    </svg>
  `;
}

function buildTrendSvg(points, color) {
  if (!points.length) return '';
  const w = 340;
  const h = 110;
  const padB = 20;
  const padT = 10;
  const maxVal = Math.max(...points.map((p) => p.value), 1);
  const barW = Math.max(3, Math.min(18, (w / points.length) * 0.62));
  const step = w / points.length;

  const bars = points
    .map((p, i) => {
      const bh = Math.max(p.value > 0 ? 3 : 1, ((p.value / maxVal) * (h - padB - padT)));
      const x = i * step + (step - barW) / 2;
      const y = h - padB - bh;
      const showLbl = points.length <= 12 || i === 0 || i === Math.floor(points.length / 2) || i === points.length - 1;
      return `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(4, barW / 2)}" fill="${p.value > 0 ? color : 'var(--line-strong)'}" opacity="${p.value > 0 ? 0.88 : 0.4}"/>
        ${showLbl ? `<text x="${(i * step + step / 2).toFixed(1)}" y="${h - 4}" text-anchor="middle" font-size="9" fill="var(--text-3)">${escHtml(p.label)}</text>` : ''}
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${w} ${h}" class="trend-svg" preserveAspectRatio="none">${bars}</svg>`;
}

export function renderStats(container, state) {
  const key = periodMode === 'year' ? cursor.slice(0, 4) : cursor.slice(0, 7);
  const bills = state.bills.filter(
    (b) => !b.deletedAt && b.type === statType && (b.date || '').startsWith(key)
  );
  const valOf = (b) => (statType === 'expense' ? getBillNetCents(b) : b.amount);
  const reimbOf = (b) => (statType === 'expense' ? getBillReimbursedCents(b) : 0);
  const total = bills.reduce((s, b) => s + valOf(b), 0);
  const totalReimb = bills.reduce((s, b) => s + reimbOf(b), 0);
  const totalGross = bills.reduce((s, b) => s + (b.amount || 0), 0);

  // Aggregate by parent category, keeping child breakdown
  const parentMap = new Map();
  for (const b of bills) {
    const disp = resolveCategoryDisplay(state.categories, b.categoryId);
    const pid = disp.parentId || 'unknown';
    if (!parentMap.has(pid)) {
      parentMap.set(pid, {
        id: pid,
        name: disp.parentName,
        color: disp.color,
        icon: disp.icon,
        amount: 0,
        reimbursed: 0,
        count: 0,
        children: new Map(),
      });
    }
    const p = parentMap.get(pid);
    const v = valOf(b);
    const r = reimbOf(b);
    p.amount += v;
    p.reimbursed += r;
    p.count += 1;
    if (disp.childId) {
      if (!p.children.has(disp.childId)) {
        p.children.set(disp.childId, { id: disp.childId, name: disp.childName, icon: disp.icon, amount: 0, reimbursed: 0, count: 0 });
      }
      const ch = p.children.get(disp.childId);
      ch.amount += v;
      ch.reimbursed += r;
      ch.count += 1;
    }
  }

  const ranked = Array.from(parentMap.values()).sort((a, b) => b.amount - a.amount || b.reimbursed - a.reimbursed);

  // Trend series
  const trendPoints = [];
  if (periodMode === 'year') {
    for (let m = 1; m <= 12; m++) {
      const mk = `${key}-${String(m).padStart(2, '0')}`;
      const val = bills.filter((b) => b.date.startsWith(mk)).reduce((s, b) => s + valOf(b), 0);
      trendPoints.push({ label: `${m}月`, value: val });
    }
  } else {
    const [y, m] = key.split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const dk = `${key}-${String(d).padStart(2, '0')}`;
      const val = bills.filter((b) => b.date === dk).reduce((s, b) => s + valOf(b), 0);
      trendPoints.push({ label: `${d}`, value: val });
    }
  }

  const trendColor = statType === 'expense' ? 'var(--accent)' : 'var(--income)';
  const periodLabel = periodMode === 'year' ? `${key} 年` : `${key.slice(0, 4)} 年 ${parseInt(key.slice(5, 7), 10)} 月`;

  container.innerHTML = `
    <div class="page-head">
      <h1 class="page-title">统计</h1>
      <div class="seg-mini">
        <button type="button" class="seg-mini-btn ${periodMode === 'month' ? 'active' : ''}" data-pm="month">月</button>
        <button type="button" class="seg-mini-btn ${periodMode === 'year' ? 'active' : ''}" data-pm="year">年</button>
      </div>
    </div>

    <div class="stats-bar">
      <div class="month-nav compact">
        <button type="button" class="icon-btn" data-nav="-1">${iconSvg('chevronLeft', 18)}</button>
        <span class="month-label num">${periodLabel}</span>
        <button type="button" class="icon-btn" data-nav="1">${iconSvg('chevronRight', 18)}</button>
      </div>
      <div class="seg-mini">
        <button type="button" class="seg-mini-btn ${statType === 'expense' ? 'active' : ''}" data-st="expense">支出</button>
        <button type="button" class="seg-mini-btn ${statType === 'income' ? 'active' : ''}" data-st="income">收入</button>
      </div>
    </div>

    <section class="card section-card donut-card">
      <div class="donut-wrap">
        ${buildDonutSvg(ranked, total)}
        <div class="donut-center">
          <div class="donut-lbl">${statType === 'expense' ? (totalReimb > 0 ? '净支出' : '总支出') : '总收入'}</div>
          <div class="donut-val num">${formatCents(total, { decimals: 'auto' })}</div>
        </div>
      </div>
      ${
        statType === 'expense' && totalReimb > 0
          ? `<div class="donut-reimb-note num">已抵扣 <span class="reimburse">${formatCents(totalReimb, { decimals: 'auto' })}</span> · 原发生额 ${formatCents(totalGross, { decimals: 'auto' })}</div>`
          : ''
      }
    </section>

    <section class="card section-card">
      <div class="card-head">
        <span class="card-title">${periodMode === 'year' ? '月度趋势' : '每日趋势'}</span>
        <span class="muted-sm num">共 ${bills.length} 笔</span>
      </div>
      ${buildTrendSvg(trendPoints, trendColor)}
    </section>

    <section class="card section-card">
      <div class="card-head">
        <span class="card-title">分类排行</span>
        <span class="muted-sm">点击一级展开二级</span>
      </div>
      ${
        ranked.length
          ? `<div class="rank-list">
              ${ranked
                .map((p) => {
                  const pct = total > 0 ? Math.round((p.amount / total) * 1000) / 10 : 0;
                  const children = Array.from(p.children.values()).sort((a, b) => b.amount - a.amount || b.reimbursed - a.reimbursed);
                  const expanded = expandedParents.has(p.id);
                  return `
                    <div class="rank-group">
                      <button type="button" class="rank-row" data-expand="${p.id}">
                        <span class="cat-dot" style="background:${p.color}1E;color:${p.color}">${iconSvg(p.icon, 17)}</span>
                        <div class="rank-body">
                          <div class="rank-top">
                            <span class="rank-name">${escHtml(p.name)} ${children.length ? iconSvg(expanded ? 'chevronUp' : 'chevronDown', 13, 'inline-chev') : ''} ${p.reimbursed > 0 ? `<span class="rank-reimb num reimburse">抵 ${formatCents(p.reimbursed, { decimals: 'auto' })}</span>` : ''}</span>
                            <span class="rank-amt num">${formatCents(p.amount)}</span>
                          </div>
                          <div class="rank-bar-row">
                            <div class="progress-track sm">
                              <div class="progress-fill" style="width:${pct}%;background:${p.color}"></div>
                            </div>
                            <span class="rank-pct num">${pct}%</span>
                          </div>
                        </div>
                      </button>
                      ${
                        expanded && children.length
                          ? `<div class="rank-children">
                              ${children
                                .map((ch) => {
                                  const cpct = p.amount > 0 ? Math.round((ch.amount / p.amount) * 100) : 0;
                                  return `
                                    <div class="rank-child">
                                      <span class="muted-sm">${escHtml(ch.name)} · ${ch.count} 笔</span>
                                      <span class="num muted-sm">${formatCents(ch.amount)}${p.amount > 0 ? ` (${cpct}%)` : ''}${ch.reimbursed > 0 ? ` · <span class="reimburse">抵${formatCents(ch.reimbursed, { decimals: 'auto' })}</span>` : ''}</span>
                                    </div>`;
                                })
                                .join('')}
                            </div>`
                          : ''
                      }
                    </div>
                  `;
                })
                .join('')}
            </div>`
          : `<div class="empty-inline">该时段暂无${statType === 'expense' ? '支出' : '收入'}数据</div>`
      }
    </section>
  `;

  container.querySelectorAll('[data-pm]').forEach((b) =>
    b.addEventListener('click', () => {
      periodMode = b.dataset.pm;
      renderStats(container, state);
    })
  );
  container.querySelectorAll('[data-st]').forEach((b) =>
    b.addEventListener('click', () => {
      statType = b.dataset.st;
      renderStats(container, state);
    })
  );
  container.querySelectorAll('[data-nav]').forEach((b) =>
    b.addEventListener('click', () => {
      shiftCursor(parseInt(b.dataset.nav, 10));
      renderStats(container, state);
    })
  );
  container.querySelectorAll('[data-expand]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.expand;
      if (expandedParents.has(id)) expandedParents.delete(id);
      else expandedParents.add(id);
      renderStats(container, state);
    })
  );
}
