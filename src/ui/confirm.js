// Shared confirmation dialog, toast (with optional undo action), opaque full-screen sub-view, and bottom sheet.
import { iconSvg } from '../icons.js';
import { formatCents, getBillReimbursedCents, getBillNetCents } from '../money.js';
import { resolveCategoryDisplay } from '../categories.js';

let activeOverlayCount = 0;
let transitioningCount = 0;
const overlayIdleListeners = new Set();
const beforeOpaqueCloseListeners = new Set();

export function isOverlayOpen() {
  return activeOverlayCount > 0;
}

export function isOverlayTransitioning() {
  return transitioningCount > 0;
}

export function onOverlayIdle(fn) {
  overlayIdleListeners.add(fn);
  return () => overlayIdleListeners.delete(fn);
}

export function onBeforeOpaqueClose(fn) {
  beforeOpaqueCloseListeners.add(fn);
  return () => beforeOpaqueCloseListeners.delete(fn);
}

function notifyBeforeOpaqueClose() {
  for (const fn of beforeOpaqueCloseListeners) {
    try {
      fn();
    } catch {
      // ignore
    }
  }
}

function notifyIdleIfReady() {
  if (transitioningCount === 0 && activeOverlayCount === 0) {
    for (const fn of overlayIdleListeners) {
      try {
        fn();
      } catch {
        // ignore
      }
    }
  }
}

function beginOverlayTransition() {
  transitioningCount++;
}

function endOverlayTransition() {
  transitioningCount = Math.max(0, transitioningCount - 1);
  notifyIdleIfReady();
}

function registerOverlayOpen() {
  activeOverlayCount++;
}

function registerOverlayClose() {
  activeOverlayCount = Math.max(0, activeOverlayCount - 1);
  notifyIdleIfReady();
}

function findScrollableAncestor(target, boundary, axis) {
  let el = target instanceof Element ? target : null;
  while (el && el !== boundary) {
    const st = window.getComputedStyle(el);
    if (axis === 'y') {
      const oy = st.overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
        return el;
      }
    } else {
      const ox = st.overflowX;
      if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 1) {
        return el;
      }
    }
    el = el.parentElement;
  }
  return null;
}

function attachScrollContainment(overlay, allowInnerScroll) {
  let startX = 0;
  let startY = 0;

  overlay.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 1) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );

  overlay.addEventListener(
    'touchmove',
    (e) => {
      if (!allowInnerScroll) {
        e.preventDefault();
        return;
      }
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (Math.abs(dx) > Math.abs(dy)) {
        const scrollerX = findScrollableAncestor(e.target, overlay, 'x');
        if (!scrollerX) e.preventDefault();
        return;
      }

      const scrollerY = findScrollableAncestor(e.target, overlay, 'y');
      if (!scrollerY) {
        e.preventDefault();
        return;
      }
      const atTop = scrollerY.scrollTop <= 0;
      const atBottom = scrollerY.scrollTop + scrollerY.clientHeight >= scrollerY.scrollHeight - 1;
      if ((dy > 0 && atTop) || (dy < 0 && atBottom)) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  overlay.addEventListener(
    'wheel',
    (e) => {
      if (!allowInnerScroll) {
        e.preventDefault();
        return;
      }
      const scrollerY = findScrollableAncestor(e.target, overlay, 'y');
      if (!scrollerY) {
        e.preventDefault();
        return;
      }
      const atTop = scrollerY.scrollTop <= 0;
      const atBottom = scrollerY.scrollTop + scrollerY.clientHeight >= scrollerY.scrollHeight - 1;
      if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atBottom)) {
        e.preventDefault();
      }
    },
    { passive: false }
  );
}

export function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let toastTimer = null;
let toastCleanupTimer = null;

function cleanupToastHostIfEmpty() {
  const host = document.getElementById('toast-host');
  if (host && host.children.length === 0) {
    host.remove();
  }
}

/**
 * Show a gentle non-blocking toast.
 * opts: { actionLabel, onAction, tone: 'default'|'warn'|'error'|'ok', duration }
 */
export function showToast(message, opts = {}) {
  const { actionLabel, onAction, tone = 'default', duration = actionLabel ? 4500 : 2800 } = opts;
  let host = document.getElementById('toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toast-host';
    host.className = 'toast-host';
    document.body.appendChild(host);
  }
  if (toastTimer) clearTimeout(toastTimer);
  if (toastCleanupTimer) clearTimeout(toastCleanupTimer);
  host.innerHTML = '';

  const el = document.createElement('div');
  el.className = `toast toast-${tone}`;
  const icon = tone === 'warn' ? iconSvg('alertCircle', 16) : tone === 'ok' ? iconSvg('check', 16) : '';
  el.innerHTML = `<span class="toast-msg">${icon}<span>${escHtml(message)}</span></span>`;
  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.className = 'toast-action';
    btn.type = 'button';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      onAction();
      el.classList.remove('show');
      setTimeout(() => {
        el.remove();
        cleanupToastHostIfEmpty();
      }, 220);
    });
    el.appendChild(btn);
  }
  host.appendChild(el);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (el.isConnected) el.classList.add('show');
    });
  });
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    toastCleanupTimer = setTimeout(() => {
      el.remove();
      cleanupToastHostIfEmpty();
    }, 250);
  }, duration);
}

/**
 * Show a mandatory confirmation dialog.
 * Returns Promise<boolean>.
 */
export function confirmDialog({
  title = '确认操作',
  message = '',
  summaryHtml = '',
  confirmText = '确认删除',
  cancelText = '取消',
  destructive = true,
} = {}) {
  return new Promise((resolve) => {
    registerOverlayOpen();
    beginOverlayTransition();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-backdrop" data-backdrop></div>
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="modal-title">${escHtml(title)}</div>
        ${message ? `<div class="modal-desc">${escHtml(message)}</div>` : ''}
        ${summaryHtml ? `<div class="modal-summary">${summaryHtml}</div>` : ''}
        <div class="modal-actions">
          <button type="button" class="btn btn-soft" data-act="cancel">${escHtml(cancelText)}</button>
          <button type="button" class="btn ${destructive ? 'btn-danger' : 'btn-primary'}" data-act="ok">${escHtml(confirmText)}</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!closed && overlay.isConnected) overlay.classList.add('show');
      });
    });
    let openDone = false;
    const markOpenDone = () => {
      if (openDone) return;
      openDone = true;
      endOverlayTransition();
    };
    const openTimer = setTimeout(markOpenDone, 220);

    const card = overlay.querySelector('.modal-card');
    let closed = false;
    let cleaned = false;
    const finish = (val) => {
      if (cleaned) return;
      cleaned = true;
      overlay.remove();
      registerOverlayClose();
      endOverlayTransition();
      resolve(val);
    };

    const close = (val) => {
      if (closed) return;
      closed = true;
      clearTimeout(openTimer);
      beginOverlayTransition();
      markOpenDone();
      if (overlay.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      overlay.classList.add('closing');
      overlay.classList.remove('show');
      const onEnd = (e) => {
        if (e.target === card && e.propertyName === 'transform') {
          card.removeEventListener('transitionend', onEnd);
          finish(val);
        }
      };
      card.addEventListener('transitionend', onEnd);
      setTimeout(() => finish(val), 240);
    };

    attachScrollContainment(overlay, false);

    overlay.querySelector('[data-backdrop]').addEventListener('click', () => close(false));
    overlay.querySelector('[data-act="cancel"]').addEventListener('click', () => close(false));
    overlay.querySelector('[data-act="ok"]').addEventListener('click', () => close(true));
  });
}

/** Build amount HTML block for bill rows (handles income, normal expense, partial & full reimbursement). */
export function buildBillAmountHtml(bill) {
  if (bill.type === 'income') {
    return `<div class="bill-amt num income">+${formatCents(bill.amount)}</div>`;
  }
  const reimb = getBillReimbursedCents(bill);
  if (reimb <= 0) {
    return `<div class="bill-amt num expense">-${formatCents(bill.amount)}</div>`;
  }
  if (reimb >= bill.amount) {
    return `
      <div class="bill-amt-col">
        <div class="bill-amt num reimburse">¥0.00</div>
        <div class="bill-amt-sub num reimburse">抵扣 ${formatCents(reimb, { decimals: 'auto' })}</div>
      </div>
    `;
  }
  return `
    <div class="bill-amt-col">
      <div class="bill-amt num expense">-${formatCents(bill.amount - reimb)}</div>
      <div class="bill-amt-sub num"><span class="reimburse">抵${formatCents(reimb, { decimals: 'auto' })}</span><span class="bill-gross-muted"> · 原${formatCents(bill.amount, { decimals: 'auto' })}</span></div>
    </div>
  `;
}

/** Build a clear summary block for a single bill deletion confirmation */
export function buildBillSummaryHtml(bill, categories) {
  const disp = resolveCategoryDisplay(categories, bill.categoryId);
  const noteSnippet = bill.note ? bill.note.slice(0, 36) : '无备注';
  const isIncome = bill.type === 'income';
  const reimb = getBillReimbursedCents(bill);
  const net = getBillNetCents(bill);
  const amtHtml = isIncome
    ? `<div class="bill-sum-amt num income">+${formatCents(bill.amount)}</div>`
    : reimb <= 0
    ? `<div class="bill-sum-amt num expense">-${formatCents(bill.amount)}</div>`
    : reimb >= bill.amount
    ? `<div class="bill-amt-col"><div class="bill-sum-amt num reimburse">¥0.00</div><div class="bill-amt-sub num reimburse">抵扣 ${formatCents(reimb, { decimals: 'auto' })}</div></div>`
    : `<div class="bill-amt-col"><div class="bill-sum-amt num expense">-${formatCents(net)}</div><div class="bill-amt-sub num reimburse">抵扣 ${formatCents(reimb, { decimals: 'auto' })}</div></div>`;
  return `
    <div class="bill-sum-row">
      <span class="cat-dot" style="background:${disp.color}22;color:${disp.color}">${iconSvg(disp.icon, 16)}</span>
      <div class="bill-sum-info">
        <div class="bill-sum-name">${escHtml(disp.fullName)}</div>
        <div class="bill-sum-meta num">${escHtml(bill.date)} ${escHtml(bill.time || '')} · ${escHtml(noteSnippet)}</div>
      </div>
      ${amtHtml}
    </div>
  `;
}

/** Open a pure-opaque full-screen sub-view that covers safe-area-inset-top seamlessly. */
export function openSubView({ title = '', headerRight = '', className = '', closeIcon = 'chevronLeft', onClose } = {}) {
  registerOverlayOpen();
  beginOverlayTransition();
  const overlay = document.createElement('div');
  overlay.className = `subview ${className}`;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  const closeLabel = closeIcon === 'x' ? '关闭' : '返回';
  const closeSize = closeIcon === 'x' ? 20 : 22;
  overlay.innerHTML = `
    <div class="subview-frame">
      <header class="subview-header">
        <button type="button" class="icon-btn" data-close aria-label="${closeLabel}">${iconSvg(closeIcon, closeSize)}</button>
        <h2 class="subview-title">${escHtml(title)}</h2>
        <div class="subview-header-right">${headerRight}</div>
      </header>
      <div class="subview-body"></div>
      <div class="subview-footer"></div>
    </div>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!closed && overlay.isConnected) overlay.classList.add('show');
    });
  });

  let openDone = false;
  const markOpenDone = () => {
    if (openDone) return;
    openDone = true;
    endOverlayTransition();
  };
  const openTimer = setTimeout(markOpenDone, 240);

  let closed = false;
  let cleaned = false;
  const finish = () => {
    if (cleaned) return;
    cleaned = true;
    overlay.remove();
    registerOverlayClose();
    endOverlayTransition();
    if (onClose) onClose();
  };

  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(openTimer);
    beginOverlayTransition();
    markOpenDone();
    if (overlay.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    // Flush deferred underlying view renders while subview is still 100% opaque
    if (activeOverlayCount === 1) {
      notifyBeforeOpaqueClose();
    }
    overlay.classList.add('closing');
    overlay.classList.remove('show');
    const onEnd = (e) => {
      if (e.target === overlay && e.propertyName === 'opacity') {
        overlay.removeEventListener('transitionend', onEnd);
        finish();
      }
    };
    overlay.addEventListener('transitionend', onEnd);
    setTimeout(finish, 260);
  };

  overlay.querySelector('[data-close]').addEventListener('click', close);

  return {
    overlay,
    frame: overlay.querySelector('.subview-frame'),
    body: overlay.querySelector('.subview-body'),
    footer: overlay.querySelector('.subview-footer'),
    headerRightEl: overlay.querySelector('.subview-header-right'),
    close,
  };
}

/** Open a bottom sheet container and return { overlay, panel, body, headerRightEl, close } */
export function openSheet({ title = '', headerRight = '', className = '', onClose } = {}) {
  registerOverlayOpen();
  beginOverlayTransition();
  const overlay = document.createElement('div');
  overlay.className = `sheet-overlay ${className}`;
  overlay.innerHTML = `
    <div class="sheet-backdrop" data-backdrop></div>
    <div class="sheet-panel" role="dialog" aria-modal="true">
      <div class="sheet-grabber"></div>
      <div class="sheet-header">
        <button type="button" class="icon-btn" data-close aria-label="关闭">${iconSvg('x', 20)}</button>
        <div class="sheet-title">${escHtml(title)}</div>
        <div class="sheet-header-right">${headerRight}</div>
      </div>
      <div class="sheet-body"></div>
    </div>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!closed && overlay.isConnected) overlay.classList.add('show');
    });
  });
  let openDone = false;
  const markOpenDone = () => {
    if (openDone) return;
    openDone = true;
    endOverlayTransition();
  };
  const openTimer = setTimeout(markOpenDone, 280);

  const panel = overlay.querySelector('.sheet-panel');
  let closed = false;
  let cleaned = false;
  const finish = () => {
    if (cleaned) return;
    cleaned = true;
    overlay.remove();
    registerOverlayClose();
    endOverlayTransition();
    if (onClose) onClose();
  };

  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(openTimer);
    beginOverlayTransition();
    markOpenDone();
    if (overlay.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    overlay.classList.add('closing');
    overlay.classList.remove('show');
    const onEnd = (e) => {
      if (e.target === panel && e.propertyName === 'transform') {
        panel.removeEventListener('transitionend', onEnd);
        finish();
      }
    };
    panel.addEventListener('transitionend', onEnd);
    setTimeout(finish, 300);
  };

  attachScrollContainment(overlay, true);

  overlay.querySelector('[data-backdrop]').addEventListener('click', close);
  overlay.querySelector('[data-close]').addEventListener('click', close);

  return {
    overlay,
    panel,
    body: overlay.querySelector('.sheet-body'),
    headerRightEl: overlay.querySelector('.sheet-header-right'),
    close,
  };
}
