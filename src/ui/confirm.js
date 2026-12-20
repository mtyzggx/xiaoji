// Shared confirmation dialog, toast (with optional undo action), and sheet scroll lock.
import { iconSvg } from '../icons.js';
import { formatCents } from '../money.js';
import { resolveCategoryDisplay } from '../categories.js';

let activeOverlayCount = 0;
let transitioningCount = 0;
let savedScrollY = 0;
const overlayIdleListeners = new Set();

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

export function lockBodyScroll() {
  if (activeOverlayCount === 0) {
    savedScrollY = window.scrollY || 0;
  }
  activeOverlayCount++;
}

export function unlockBodyScroll() {
  activeOverlayCount = Math.max(0, activeOverlayCount - 1);
  if (activeOverlayCount === 0) {
    // Reset any micro scroll drift (e.g. after iOS virtual keyboard dismissal)
    // without toggling html/body overflow (which triggers WebKit layer rebuild & divider flicker)
    if (window.scrollY !== savedScrollY) {
      window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' });
    }
    notifyIdleIfReady();
  }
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
  void el.offsetHeight;
  requestAnimationFrame(() => el.classList.add('show'));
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
    lockBodyScroll();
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
    void overlay.offsetHeight;
    requestAnimationFrame(() => {
      if (!closed && overlay.isConnected) overlay.classList.add('show');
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
      unlockBodyScroll();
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

/** Build a clear summary block for a single bill deletion confirmation */
export function buildBillSummaryHtml(bill, categories) {
  const disp = resolveCategoryDisplay(categories, bill.categoryId);
  const noteSnippet = bill.note ? bill.note.slice(0, 36) : '无备注';
  const sign = bill.type === 'income' ? '+' : '-';
  return `
    <div class="bill-sum-row">
      <span class="cat-dot" style="background:${disp.color}22;color:${disp.color}">${iconSvg(disp.icon, 16)}</span>
      <div class="bill-sum-info">
        <div class="bill-sum-name">${escHtml(disp.fullName)}</div>
        <div class="bill-sum-meta">${escHtml(bill.date)} ${escHtml(bill.time || '')} · ${escHtml(noteSnippet)}</div>
      </div>
      <div class="bill-sum-amt num ${bill.type}">${sign}${formatCents(bill.amount)}</div>
    </div>
  `;
}

/** Open a bottom sheet container and return { overlay, panel, body, headerRightEl, close } */
export function openSheet({ title = '', headerRight = '', className = '', onClose } = {}) {
  lockBodyScroll();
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
  void overlay.offsetHeight;
  requestAnimationFrame(() => {
    if (!closed && overlay.isConnected) overlay.classList.add('show');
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
    unlockBodyScroll();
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
