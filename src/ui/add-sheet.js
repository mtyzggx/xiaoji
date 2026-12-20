// Fast bill entry & editing sheet with built-in calculator keypad,
// two-level category picker, and quick backfill date/time selection.
import { iconSvg } from '../icons.js';
import { formatCents, evalExpressionCents, hasOperator, centsToPlainYuan } from '../money.js';
import { getTopCategories, getChildCategories, findCategory } from '../categories.js';
import { getState, addBill, updateBill, softDeleteBill, restoreBill, todayYMD, nowHM } from '../store.js';
import { checkOverspendAfterSave } from '../budget.js';
import { openSheet, showToast, confirmDialog, buildBillSummaryHtml, escHtml } from './confirm.js';

function offsetYMD(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function openAddSheet(opts = {}) {
  const { editBill = null, presetDate = null, onSaved = null } = opts;
  const state = getState();
  const today = todayYMD();

  let type = editBill ? editBill.type : 'expense';
  let expr = editBill ? centsToPlainYuan(editBill.amount).replace(/\.00$/, '') : '';
  let date = editBill ? editBill.date : presetDate || today;
  let time = editBill ? editBill.time || '12:00' : nowHM();
  let note = editBill ? editBill.note || '' : '';

  let selectedTopId = null;
  let selectedCatId = editBill ? editBill.categoryId : null;

  function syncTopFromCat() {
    const tops = getTopCategories(state.categories, type);
    if (!tops.length) return;
    if (selectedCatId) {
      const found = findCategory(state.categories, selectedCatId);
      if (found && found.type === type) {
        selectedTopId = found.parentId || found.id;
        return;
      }
    }
    selectedTopId = tops[0].id;
    selectedCatId = tops[0].id;
  }
  syncTopFromCat();

  const headerRight = editBill
    ? `<button type="button" class="icon-btn danger-text" data-del aria-label="删除">${iconSvg('trash', 19)}</button>`
    : '';

  const sheet = openSheet({
    title: editBill ? '编辑账单' : '记一笔',
    headerRight,
    className: 'sheet-add',
  });

  if (editBill) {
    sheet.headerRightEl.querySelector('[data-del]').addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: '删除这笔账单？',
        message: '删除后可在「设置 → 最近删除」中 30 天内恢复。',
        summaryHtml: buildBillSummaryHtml(editBill, state.categories),
        confirmText: '确认删除',
      });
      if (!ok) return;
      softDeleteBill(editBill.id);
      sheet.close();
      showToast('已移至最近删除', {
        actionLabel: '撤销',
        onAction: () => {
          restoreBill(editBill.id);
          showToast('已恢复账单', { tone: 'ok' });
        },
      });
    });
  }

  function render() {
    const tops = getTopCategories(state.categories, type);
    const children = selectedTopId ? getChildCategories(state.categories, type, selectedTopId) : [];
    const evalCents = evalExpressionCents(expr);
    const showEq = hasOperator(expr);
    const isBackfill = date !== today;
    const yesterday = offsetYMD(-1);
    const dayBefore = offsetYMD(-2);

    const CAT_COLS = 5;
    const subRowHtml = (colIdx) =>
      children.length > 0
        ? `
          <div class="subcat-inline-wrap" style="--caret-left:${(colIdx + 0.5) * (100 / CAT_COLS)}%">
            <div class="subcat-row subcat-inline">
              <button type="button" class="sub-chip ${selectedCatId === selectedTopId ? 'active' : ''}" data-sub="${selectedTopId}">
                不细分
              </button>
              ${children
                .map(
                  (ch) => `
                  <button type="button" class="sub-chip ${selectedCatId === ch.id ? 'active' : ''}" data-sub="${ch.id}">
                    ${iconSvg(ch.icon, 14)}
                    <span>${escHtml(ch.name)}</span>
                  </button>`
                )
                .join('')}
            </div>
          </div>
        `
        : '';

    let catGridHtml = '';
    for (let i = 0; i < tops.length; i += CAT_COLS) {
      const row = tops.slice(i, i + CAT_COLS);
      let activeColInRow = -1;
      catGridHtml += row
        .map((c, idx) => {
          const active = c.id === selectedTopId;
          if (active) activeColInRow = idx;
          return `
            <button type="button" class="cat-pick ${active ? 'active' : ''}" data-top="${c.id}">
              <span class="cat-pick-ico" style="${active ? `background:${c.color};color:#fff` : `background:${c.color}1E;color:${c.color}`}">
                ${iconSvg(c.icon, 20)}
              </span>
              <span class="cat-pick-name">${escHtml(c.name)}</span>
            </button>
          `;
        })
        .join('');
      if (activeColInRow !== -1 && children.length > 0) {
        catGridHtml += subRowHtml(activeColInRow);
      }
    }

    sheet.body.innerHTML = `
      <div class="add-type-bar">
        <button type="button" class="seg-btn ${type === 'expense' ? 'active' : ''}" data-type="expense">支出</button>
        <button type="button" class="seg-btn ${type === 'income' ? 'active' : ''}" data-type="income">收入</button>
      </div>

      <div class="add-cat-grid">${catGridHtml}</div>

      <div class="add-dock">
        <div class="add-amount-box">
          <div class="add-amount-meta">
            ${isBackfill ? `<span class="backfill-pill">${iconSvg('clock', 12)} 补记 ${escHtml(date)}</span>` : `<span class="muted-sm">当前金额</span>`}
            ${showEq ? `<span class="expr-preview num">= ${formatCents(evalCents)}</span>` : ''}
          </div>
          <div class="add-amount-display num ${type}">
            <span class="yen">¥</span>
            <span class="val">${escHtml(expr || '0.00')}</span>
          </div>
        </div>

        <div class="add-date-bar">
          <button type="button" class="date-chip ${date === today ? 'active' : ''}" data-d="${today}">今天</button>
          <button type="button" class="date-chip ${date === yesterday ? 'active' : ''}" data-d="${yesterday}">昨天</button>
          <button type="button" class="date-chip ${date === dayBefore ? 'active' : ''}" data-d="${dayBefore}">前天</button>
          <label class="date-chip date-chip-custom ${date !== today && date !== yesterday && date !== dayBefore ? 'active' : ''}">
            ${iconSvg('calendar', 13)}
            <span>${date !== today && date !== yesterday && date !== dayBefore ? escHtml(date.slice(5)) : '自选'}</span>
            <input type="datetime-local" class="hidden-dt" value="${escHtml(date)}T${escHtml(time)}" data-dt />
          </label>
        </div>

        <div class="add-note-row">
          ${iconSvg('edit', 15)}
          <input type="text" class="add-note-input" placeholder="添加备注（仅此处呼出输入法）" value="${escHtml(note)}" maxlength="80" data-note />
        </div>

        <div class="keypad">
          <button type="button" class="kp-btn" data-k="7">7</button>
          <button type="button" class="kp-btn" data-k="8">8</button>
          <button type="button" class="kp-btn" data-k="9">9</button>
          <button type="button" class="kp-btn kp-fn" data-k="back" aria-label="退格">${iconSvg('backspace', 20)}</button>

          <button type="button" class="kp-btn" data-k="4">4</button>
          <button type="button" class="kp-btn" data-k="5">5</button>
          <button type="button" class="kp-btn" data-k="6">6</button>
          <button type="button" class="kp-btn kp-op" data-k="+">+</button>

          <button type="button" class="kp-btn" data-k="1">1</button>
          <button type="button" class="kp-btn" data-k="2">2</button>
          <button type="button" class="kp-btn" data-k="3">3</button>
          <button type="button" class="kp-btn kp-op" data-k="-">−</button>

          <button type="button" class="kp-btn kp-fn" data-k="clear">C</button>
          <button type="button" class="kp-btn" data-k="0">0</button>
          <button type="button" class="kp-btn" data-k=".">.</button>
          <button type="button" class="kp-btn kp-save" data-k="save">${showEq ? '=' : editBill ? '更新' : '保存'}</button>
        </div>
      </div>
    `;

    // Wire events
    sheet.body.querySelectorAll('[data-type]').forEach((b) => {
      b.addEventListener('click', () => {
        type = b.dataset.type;
        selectedCatId = null;
        syncTopFromCat();
        render();
      });
    });

    sheet.body.querySelectorAll('[data-top]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedTopId = b.dataset.top;
        selectedCatId = b.dataset.top;
        render();
      });
    });

    sheet.body.querySelectorAll('[data-sub]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedCatId = b.dataset.sub;
        render();
      });
    });

    sheet.body.querySelectorAll('[data-d]').forEach((b) => {
      b.addEventListener('click', () => {
        date = b.dataset.d;
        render();
      });
    });

    const dtInput = sheet.body.querySelector('[data-dt]');
    dtInput.addEventListener('change', () => {
      if (!dtInput.value) return;
      const [dPart, tPart] = dtInput.value.split('T');
      if (dPart) date = dPart;
      if (tPart) time = tPart.slice(0, 5);
      render();
    });

    const noteInput = sheet.body.querySelector('[data-note]');
    noteInput.addEventListener('input', () => {
      note = noteInput.value;
    });

    sheet.body.querySelectorAll('[data-k]').forEach((btn) => {
      btn.addEventListener('click', () => handleKey(btn.dataset.k));
    });
  }

  function handleKey(k) {
    if (k === 'clear') {
      expr = '';
      render();
      return;
    }
    if (k === 'back') {
      expr = expr.slice(0, -1);
      render();
      return;
    }
    if (k === 'save') {
      if (hasOperator(expr)) {
        const res = evalExpressionCents(expr);
        expr = res > 0 ? centsToPlainYuan(res).replace(/\.00$/, '') : '';
        render();
        return;
      }
      save();
      return;
    }
    if (k === '+' || k === '-') {
      if (!expr) return;
      if (/[+-]$/.test(expr)) {
        expr = expr.slice(0, -1) + k;
      } else if (expr.endsWith('.')) {
        expr = expr.slice(0, -1) + k;
      } else {
        expr += k;
      }
      render();
      return;
    }
    if (k === '.') {
      const lastSeg = expr.split(/[+-]/).pop();
      if (lastSeg.includes('.')) return;
      expr += lastSeg === '' ? '0.' : '.';
      render();
      return;
    }
    // Digit 0-9
    const lastSeg = expr.split(/[+-]/).pop();
    if (lastSeg.includes('.')) {
      const dec = lastSeg.split('.')[1];
      if (dec.length >= 2) return;
    }
    if (lastSeg === '0') {
      expr = expr.slice(0, -1) + k;
    } else if (lastSeg.length < 9) {
      expr += k;
    }
    render();
  }

  function save() {
    const cents = evalExpressionCents(expr);
    if (cents <= 0) {
      showToast('请输入大于 0 的金额', { tone: 'warn' });
      return;
    }
    if (!selectedCatId) {
      showToast('请选择分类', { tone: 'warn' });
      return;
    }

    let savedBill;
    if (editBill) {
      savedBill = updateBill(editBill.id, {
        type,
        amount: cents,
        categoryId: selectedCatId,
        date,
        time,
        note: note.trim(),
      });
    } else {
      savedBill = addBill({
        type,
        amount: cents,
        categoryId: selectedCatId,
        date,
        time,
        note: note.trim(),
      });
    }

    const latest = getState();
    const alerts = checkOverspendAfterSave(savedBill, latest.bills, latest.categories, latest.budgets, todayYMD());
    sheet.close();

    if (alerts.length > 0) {
      const first = alerts[0];
      showToast(`${first.label}已超支 ${formatCents(first.overAmount)}`, { tone: 'warn', duration: 4200 });
    } else if (date !== todayYMD()) {
      showToast(`已补记至 ${date}`, { tone: 'ok' });
    } else {
      showToast(editBill ? '已更新账单' : '已记一笔', { tone: 'ok', duration: 1800 });
    }
    if (onSaved) onSaved(savedBill);
  }

  render();
}
