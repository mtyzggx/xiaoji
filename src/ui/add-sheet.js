// Fast bill entry & editing full-screen opaque sub-view with built-in calculator keypad,
// reimbursement / medical deduction support, collapsible L1->L2 category picker with
// auto-scroll anti-occlusion, and visualViewport keyboard stabilization.
import { iconSvg } from '../icons.js';
import {
  formatCents,
  evalExpressionCents,
  hasOperator,
  centsToPlainYuan,
  getBillReimbursedCents,
  getBillReimburseState,
} from '../money.js';
import { getTopCategories, getChildCategories, findCategory } from '../categories.js';
import { getState, addBill, updateBill, softDeleteBill, restoreBill, todayYMD, nowHM } from '../store.js';
import { checkOverspendAfterSave } from '../budget.js';
import { openSubView, showToast, confirmDialog, buildBillSummaryHtml, escHtml } from './confirm.js';

function offsetYMD(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function centsToExpr(cents) {
  return centsToPlainYuan(cents).replace(/\.00$/, '');
}

export function openAddSheet(opts = {}) {
  const { editBill = null, presetDate = null, onSaved = null } = opts;
  const state = getState();
  const today = todayYMD();

  let type = editBill ? editBill.type : 'expense';
  let expr = editBill ? centsToExpr(editBill.amount) : '';
  let date = editBill ? editBill.date : presetDate || today;
  let time = editBill ? editBill.time || '12:00' : nowHM();
  let note = editBill ? editBill.note || '' : '';

  const initReimbCents = editBill ? getBillReimbursedCents(editBill) : 0;
  let reimbMode = editBill ? getBillReimburseState(editBill) : 'none'; // 'none' | 'full' | 'partial'
  let reimbExpr = reimbMode === 'partial' && initReimbCents > 0 ? centsToExpr(initReimbCents) : '';
  let activeField = 'amount'; // 'amount' | 'reimb'

  let selectedTopId = null;
  let selectedCatId = editBill ? editBill.categoryId : null;
  let expandedTopId = null;
  let noteFocused = false;

  function syncTopFromCat({ init = false } = {}) {
    const tops = getTopCategories(state.categories, type);
    if (!tops.length) return;
    if (selectedCatId) {
      const found = findCategory(state.categories, selectedCatId);
      if (found && found.type === type) {
        selectedTopId = found.parentId || found.id;
        if (init && editBill && found.parentId) {
          expandedTopId = found.parentId;
        } else {
          expandedTopId = null;
        }
        return;
      }
    }
    selectedTopId = tops[0].id;
    selectedCatId = tops[0].id;
    expandedTopId = null;
  }
  syncTopFromCat({ init: true });

  const headerRight = editBill
    ? `<button type="button" class="icon-btn danger-text" data-del aria-label="删除">${iconSvg('trash', 19)}</button>`
    : '';

  let sheet;
  const vv = window.visualViewport;
  const syncViewport = () => {
    if (!sheet || !sheet.overlay.isConnected) return;
    const kbOpen = noteFocused || (vv && vv.height < window.innerHeight - 80);
    if (kbOpen) {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      if (vv) {
        sheet.overlay.style.height = `${Math.round(vv.height)}px`;
        sheet.overlay.style.top = '0px';
      }
    } else {
      sheet.overlay.style.height = '';
      sheet.overlay.style.top = '';
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
    }
  };

  const cleanupViewport = () => {
    if (vv) {
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
    }
    if (window.scrollY !== 0 || window.scrollX !== 0) {
      window.scrollTo(0, 0);
    }
  };

  sheet = openSubView({
    title: editBill ? '编辑账单' : '记一笔',
    headerRight,
    className: 'subview-add',
    closeIcon: 'x',
    onClose: cleanupViewport,
  });

  if (vv) {
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
  }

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

  function render({ ensureSubVisible = false } = {}) {
    if (!noteFocused) {
      sheet.overlay.classList.remove('note-editing');
      sheet.overlay.style.height = '';
      sheet.overlay.style.top = '';
    }

    const prevCatScroll = sheet.body.querySelector('.add-cat-grid')?.scrollTop || 0;
    const prevSubScroll = sheet.body.querySelector('.subcat-inline')?.scrollLeft || 0;

    const tops = getTopCategories(state.categories, type);
    const expandedChildren = expandedTopId ? getChildCategories(state.categories, type, expandedTopId) : [];
    const evalGross = evalExpressionCents(expr);
    const evalReimb = evalExpressionCents(reimbExpr);
    const activeExpr = type === 'expense' && reimbMode === 'partial' && activeField === 'reimb' ? reimbExpr : expr;
    const activeEval = type === 'expense' && reimbMode === 'partial' && activeField === 'reimb' ? evalReimb : evalGross;
    const showEq = hasOperator(activeExpr);
    const isBackfill = date !== today;
    const yesterday = offsetYMD(-1);
    const dayBefore = offsetYMD(-2);

    const CAT_COLS = 5;
    const subRowHtml = (colIdx) =>
      expandedChildren.length > 0
        ? `
          <div class="subcat-inline-wrap" style="--caret-left:${(colIdx + 0.5) * (100 / CAT_COLS)}%">
            <div class="subcat-row subcat-inline">
              <button type="button" class="sub-chip ${selectedCatId === expandedTopId ? 'active' : ''}" data-sub="${expandedTopId}">
                不细分
              </button>
              ${expandedChildren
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
      let expandedColInRow = -1;
      catGridHtml += row
        .map((c, idx) => {
          const active = c.id === selectedTopId;
          if (expandedTopId && c.id === expandedTopId) expandedColInRow = idx;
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
      if (expandedColInRow !== -1 && expandedChildren.length > 0) {
        catGridHtml += subRowHtml(expandedColInRow);
      }
    }

    const reimbBarHtml =
      type === 'expense'
        ? `
          <div class="reimb-bar">
            <span class="reimb-bar-lbl">${iconSvg('shield', 13)} 报销/医保</span>
            <div class="reimb-pills">
              <button type="button" class="reimb-chip ${reimbMode === 'none' ? 'active' : ''}" data-rmode="none">普通</button>
              <button type="button" class="reimb-chip ${reimbMode === 'full' ? 'active' : ''}" data-rmode="full">全额抵扣</button>
              <button type="button" class="reimb-chip ${reimbMode === 'partial' ? 'active' : ''}" data-rmode="partial">部分抵扣</button>
            </div>
          </div>
        `
        : '';

    let amountBoxHtml = '';
    if (type === 'expense' && reimbMode === 'partial') {
      const netPreview = evalGross - evalReimb;
      const reimbOver = evalGross > 0 && evalReimb > evalGross;
      amountBoxHtml = `
        <div class="partial-amt-bar">
          <button type="button" class="partial-amt-box ${activeField === 'amount' ? 'active' : ''}" data-focus-field="amount">
            <span class="partial-amt-lbl">原消费</span>
            <span class="partial-amt-val num"><span class="yen">¥</span>${escHtml(expr || '0.00')}</span>
          </button>
          <button type="button" class="partial-amt-box reimb-box ${activeField === 'reimb' ? 'active' : ''}" data-focus-field="reimb">
            <span class="partial-amt-lbl">报销/抵扣</span>
            <span class="partial-amt-val num reimburse"><span class="yen">¥</span>${escHtml(reimbExpr || '0.00')}</span>
          </button>
        </div>
        <div class="partial-net-row">
          ${isBackfill ? `<span class="backfill-pill">${iconSvg('clock', 11)} 补记 ${escHtml(date)}</span>` : '<span></span>'}
          <span class="num ${reimbOver ? 'warn-text' : 'muted-sm'}">
            ${showEq ? `= ${formatCents(activeEval)} · ` : ''}${reimbOver ? '抵扣超出原消费' : `实付净支出 ${formatCents(Math.max(0, netPreview))}`}
          </span>
        </div>
      `;
    } else if (type === 'expense' && reimbMode === 'full') {
      amountBoxHtml = `
        <div class="add-amount-box">
          <div class="add-amount-meta">
            ${isBackfill ? `<span class="backfill-pill">${iconSvg('clock', 12)} 补记 ${escHtml(date)}</span>` : ''}
            <span class="reimb-pill">全额抵扣 · 实付 ¥0.00</span>
            ${showEq ? `<span class="expr-preview num">= ${formatCents(evalGross)}</span>` : ''}
          </div>
          <div class="add-amount-display num reimburse">
            <span class="yen">¥</span>
            <span class="val">${escHtml(expr || '0.00')}</span>
          </div>
        </div>
      `;
    } else {
      amountBoxHtml = `
        <div class="add-amount-box">
          <div class="add-amount-meta">
            ${isBackfill ? `<span class="backfill-pill">${iconSvg('clock', 12)} 补记 ${escHtml(date)}</span>` : `<span class="muted-sm">当前金额</span>`}
            ${showEq ? `<span class="expr-preview num">= ${formatCents(evalGross)}</span>` : ''}
          </div>
          <div class="add-amount-display num ${type}">
            <span class="yen">¥</span>
            <span class="val">${escHtml(expr || '0.00')}</span>
          </div>
        </div>
      `;
    }

    sheet.body.innerHTML = `
      <div class="add-type-bar">
        <button type="button" class="seg-btn ${type === 'expense' ? 'active' : ''}" data-type="expense">支出</button>
        <button type="button" class="seg-btn ${type === 'income' ? 'active' : ''}" data-type="income">收入</button>
      </div>

      <div class="add-cat-grid">${catGridHtml}</div>

      <div class="add-dock">
        ${amountBoxHtml}
        ${reimbBarHtml}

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
          <input type="text" class="add-note-input" placeholder="添加备注（仅此处呼出输入法）" value="${escHtml(note)}" maxlength="80" enterkeyhint="done" autocomplete="off" data-note />
          <button type="button" class="note-done-btn" data-note-done>完成</button>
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

    const grid = sheet.body.querySelector('.add-cat-grid');
    if (grid && prevCatScroll) grid.scrollTop = prevCatScroll;
    const subEl = sheet.body.querySelector('.subcat-inline');
    if (subEl && prevSubScroll) subEl.scrollLeft = prevSubScroll;

    if (ensureSubVisible && expandedTopId && grid) {
      requestAnimationFrame(() => {
        if (!grid.isConnected) return;
        const subWrap = grid.querySelector('.subcat-inline-wrap');
        const topBtn = grid.querySelector(`[data-top="${expandedTopId}"]`);
        const gRect = grid.getBoundingClientRect();
        if (subWrap) {
          const sRect = subWrap.getBoundingClientRect();
          if (sRect.bottom > gRect.bottom - 10) {
            const delta = sRect.bottom - (gRect.bottom - 10);
            grid.scrollTo({ top: grid.scrollTop + delta, behavior: 'smooth' });
            return;
          }
        }
        if (topBtn) {
          const tRect = topBtn.getBoundingClientRect();
          if (tRect.top < gRect.top + 6) {
            const delta = gRect.top + 6 - tRect.top;
            grid.scrollTo({ top: Math.max(0, grid.scrollTop - delta), behavior: 'smooth' });
          }
        }
      });
    }

    // Wire events
    sheet.body.querySelectorAll('[data-type]').forEach((b) => {
      b.addEventListener('click', () => {
        type = b.dataset.type;
        if (type !== 'expense') {
          reimbMode = 'none';
          reimbExpr = '';
          activeField = 'amount';
        }
        selectedCatId = null;
        expandedTopId = null;
        syncTopFromCat();
        render();
      });
    });

    sheet.body.querySelectorAll('[data-top]').forEach((b) => {
      b.addEventListener('click', () => {
        const clickedId = b.dataset.top;
        if (clickedId === expandedTopId) {
          expandedTopId = null;
          selectedTopId = clickedId;
          selectedCatId = clickedId;
          render();
          return;
        }
        selectedTopId = clickedId;
        selectedCatId = clickedId;
        const kids = getChildCategories(state.categories, type, clickedId);
        expandedTopId = kids.length > 0 ? clickedId : null;
        render({ ensureSubVisible: Boolean(expandedTopId) });
      });
    });

    sheet.body.querySelectorAll('[data-sub]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedCatId = b.dataset.sub;
        render();
      });
    });

    sheet.body.querySelectorAll('[data-rmode]').forEach((b) => {
      b.addEventListener('click', () => {
        const mode = b.dataset.rmode;
        reimbMode = mode;
        if (mode === 'partial') {
          activeField = 'reimb';
        } else if (mode === 'full') {
          activeField = 'amount';
        } else {
          reimbExpr = '';
          activeField = 'amount';
        }
        render();
      });
    });

    sheet.body.querySelectorAll('[data-focus-field]').forEach((b) => {
      b.addEventListener('click', () => {
        activeField = b.dataset.focusField;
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
    const noteDoneBtn = sheet.body.querySelector('[data-note-done]');
    noteInput.addEventListener('focus', () => {
      noteFocused = true;
      sheet.overlay.classList.add('note-editing');
      syncViewport();
    });
    noteInput.addEventListener('input', () => {
      note = noteInput.value;
    });
    noteInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        noteInput.blur();
      }
    });
    noteInput.addEventListener('blur', () => {
      noteFocused = false;
      sheet.overlay.classList.remove('note-editing');
      sheet.overlay.style.height = '';
      sheet.overlay.style.top = '';
      window.scrollTo(0, 0);
      requestAnimationFrame(() => window.scrollTo(0, 0));
    });
    noteDoneBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
    });
    noteDoneBtn.addEventListener('click', () => {
      noteInput.blur();
    });

    sheet.body.querySelectorAll('[data-k]').forEach((btn) => {
      btn.addEventListener('click', () => handleKey(btn.dataset.k));
    });
  }

  function handleKey(k) {
    const editingReimb = type === 'expense' && reimbMode === 'partial' && activeField === 'reimb';
    let target = editingReimb ? reimbExpr : expr;
    const setTarget = (val) => {
      if (editingReimb) reimbExpr = val;
      else expr = val;
    };

    if (k === 'clear') {
      setTarget('');
      render();
      return;
    }
    if (k === 'back') {
      setTarget(target.slice(0, -1));
      render();
      return;
    }
    if (k === 'save') {
      if (hasOperator(target)) {
        const res = evalExpressionCents(target);
        setTarget(res > 0 ? centsToExpr(res) : '');
        render();
        return;
      }
      save();
      return;
    }
    if (k === '+' || k === '-') {
      if (!target) return;
      if (/[+-]$/.test(target) || target.endsWith('.')) {
        setTarget(target.slice(0, -1) + k);
      } else {
        setTarget(target + k);
      }
      render();
      return;
    }
    if (k === '.') {
      const lastSeg = target.split(/[+-]/).pop();
      if (lastSeg.includes('.')) return;
      setTarget(target + (lastSeg === '' ? '0.' : '.'));
      render();
      return;
    }
    // Digit 0-9
    const lastSeg = target.split(/[+-]/).pop();
    if (lastSeg.includes('.')) {
      const dec = lastSeg.split('.')[1];
      if (dec.length >= 2) return;
    }
    if (lastSeg === '0') {
      setTarget(target.slice(0, -1) + k);
    } else if (lastSeg.length < 9) {
      setTarget(target + k);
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

    let reimbursedAmount = 0;
    if (type === 'expense') {
      if (reimbMode === 'full') {
        reimbursedAmount = cents;
      } else if (reimbMode === 'partial') {
        const rCents = evalExpressionCents(reimbExpr);
        if (rCents <= 0) {
          activeField = 'reimb';
          render();
          showToast('请输入大于 0 的报销/抵扣金额', { tone: 'warn' });
          return;
        }
        if (rCents > cents) {
          activeField = 'reimb';
          render();
          showToast('报销金额不能大于原消费金额', { tone: 'warn' });
          return;
        }
        reimbursedAmount = rCents;
      }
    }

    let savedBill;
    if (editBill) {
      savedBill = updateBill(editBill.id, {
        type,
        amount: cents,
        reimbursedAmount,
        categoryId: selectedCatId,
        date,
        time,
        note: note.trim(),
      });
    } else {
      savedBill = addBill({
        type,
        amount: cents,
        reimbursedAmount,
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
    } else if (reimbursedAmount > 0 && reimbursedAmount >= cents) {
      showToast('已记一笔（全额抵扣）', { tone: 'ok', duration: 2000 });
    } else {
      showToast(editBill ? '已更新账单' : '已记一笔', { tone: 'ok', duration: 1800 });
    }
    if (onSaved) onSaved(savedBill);
  }

  render({ ensureSubVisible: Boolean(expandedTopId) });
}
