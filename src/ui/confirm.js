// Shared confirmation dialog, toast (with optional undo action), and sheet scroll lock.
import { iconSvg } from '../icons.js';
import { formatCents } from '../money.js';
import { resolveCategoryDisplay } from '../categories.js';

let lockCount = 0;
let savedScrollY = 0;

export function lockBodyScroll() {
  if (lockCount === 0) {
    savedScrollY = window.scrollY || 0;
    document.documentElement.classList.add('sheet-open');
    document.body.classList.add('sheet-open');
  }
  lockCount++;
}

export function unlockBodyScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    document.documentElement.classList.remove('sheet-open');
    document.body.classList.remove('sheet-open');
    // Reset any micro scroll drift (e.g. after iOS virtual keyboard dismissal)
    if (window.scrollY !== savedScrollY) {
      window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' });
    }
  }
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
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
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
    requestAnimationFrame(() => overlay.classList.add('show'));

    let closed = false;
    const close = (val) => {
      if (closed) return;
      closed = true;
      if (overlay.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      overlay.classList.remove('show');
      setTimeout(() => {
        overlay.remove();
        unlockBodyScroll();
        resolve(val);
      }, 180);
    };

    overlay.addEventListener(
      'touchmove',
      (e) => {
        if (e.target === overlay) e.preventDefault();
      },
      { passive: false }
    );

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close(false);
    });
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

/** Open a bottom sheet container and return { overlay, body, close } */
export function openSheet({ title = '', headerRight = '', className = '', onClose } = {}) {
  lockBodyScroll();
  const overlay = document.createElement('div');
  overlay.className = `sheet-overlay ${className}`;
  overlay.innerHTML = `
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
  requestAnimationFrame(() => overlay.classList.add('show'));

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    if (overlay.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    overlay.classList.remove('show');
    setTimeout(() => {
      overlay.remove();
      unlockBodyScroll();
      if (onClose) onClose();
    }, 240);
  };

  overlay.addEventListener(
    'touchmove',
    (e) => {
      if (!e.target.closest('.sheet-body')) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  overlay.querySelector('[data-close]').addEventListener('click', close);

  return {
    overlay,
    panel: overlay.querySelector('.sheet-panel'),
    body: overlay.querySelector('.sheet-body'),
    headerRightEl: overlay.querySelector('.sheet-header-right'),
    close,
  };
}
