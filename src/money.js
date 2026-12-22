// Integer-cent arithmetic & safe calculator expression evaluator.
// All monetary values inside the app are stored strictly as integer cents (分).

/**
 * Parse a decimal string (e.g. "12.34", "¥1,234.5", "-5") into integer cents.
 * Returns null if invalid.
 */
export function parseToCents(input) {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    return Math.round(input * 100);
  }
  const cleaned = String(input)
    .replace(/[¥￥$,\s]/g, '')
    .trim();
  if (!cleaned) return null;
  const m = cleaned.match(/^([+-]?)(\d*)(?:\.(\d*))?$/);
  if (!m) return null;
  const sign = m[1] === '-' ? -1 : 1;
  const intPart = m[2] || '0';
  const fracRaw = m[3] || '';
  if (!m[2] && !fracRaw) return null;
  // Round to nearest cent if more than 2 decimal places
  const fracStr = (fracRaw + '000').slice(0, 3);
  let cents = parseInt(intPart, 10) * 100 + parseInt(fracStr.slice(0, 2), 10);
  if (parseInt(fracStr[2], 10) >= 5) cents += 1;
  return sign * cents;
}

/**
 * Format integer cents to display string.
 * opts: { symbol: true|false, sign: false|true, decimals: 2|'auto', comma: true }
 */
export function formatCents(cents, opts = {}) {
  const {
    symbol = true,
    sign = false,
    decimals = 2,
    comma = true,
  } = opts;
  const n = Math.round(Number(cents) || 0);
  const abs = Math.abs(n);
  const yuan = Math.floor(abs / 100);
  const fen = abs % 100;
  let intStr = String(yuan);
  if (comma) {
    intStr = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  let numStr = intStr;
  if (decimals === 2) {
    numStr += '.' + String(fen).padStart(2, '0');
  } else if (decimals === 'auto') {
    if (fen !== 0) {
      const f = String(fen).padStart(2, '0').replace(/0+$/, '');
      numStr += '.' + f;
    }
  }
  const prefix = n < 0 ? '-' : sign && n > 0 ? '+' : '';
  return prefix + (symbol ? '¥' : '') + numStr;
}

/** Format cents as plain numeric string for CSV/Excel (e.g. "12.50") */
export function centsToPlainYuan(cents) {
  const n = Math.round(Number(cents) || 0);
  const abs = Math.abs(n);
  const yuan = Math.floor(abs / 100);
  const fen = abs % 100;
  return (n < 0 ? '-' : '') + yuan + '.' + String(fen).padStart(2, '0');
}

/**
 * Evaluate a simple +/- expression strictly in integer cents.
 * Supports e.g. "12.5+3.2-1", "100-20.55", "+5.5".
 * Trailing operators are ignored for live preview.
 */
export function evalExpressionCents(expr) {
  if (!expr) return 0;
  let s = String(expr).replace(/\s+/g, '');
  // Strip trailing operators or dots for safe evaluation
  while (s.length && /[+\-.]$/.test(s)) {
    s = s.slice(0, -1);
  }
  if (!s) return 0;
  // Tokenize into signed numbers
  const tokens = s.match(/[+-]?(?:\d+(?:\.\d*)?|\.\d+)/g);
  if (!tokens) return 0;
  let total = 0;
  for (const tok of tokens) {
    const val = parseToCents(tok);
    if (val === null) continue;
    total += val;
  }
  return total;
}

/** Check if an expression contains a binary + or - operator */
export function hasOperator(expr) {
  if (!expr) return false;
  const s = String(expr).trim();
  return /[+-]/.test(s.slice(1));
}

/** Return reimbursed/deducted integer cents for an expense bill (clamped to [0, amount]). */
export function getBillReimbursedCents(bill) {
  if (!bill || bill.type !== 'expense') return 0;
  const gross = Math.max(0, Math.round(Number(bill.amount) || 0));
  const raw = Math.round(Number(bill.reimbursedAmount) || 0);
  if (raw <= 0) return 0;
  return Math.min(gross, raw);
}

/** Return net out-of-pocket integer cents for a bill (expense minus reimbursement; full amount for income). */
export function getBillNetCents(bill) {
  if (!bill) return 0;
  const gross = Math.max(0, Math.round(Number(bill.amount) || 0));
  if (bill.type !== 'expense') return gross;
  return Math.max(0, gross - getBillReimbursedCents(bill));
}

/** Return reimbursement state: 'none' | 'partial' | 'full'. */
export function getBillReimburseState(bill) {
  if (!bill || bill.type !== 'expense') return 'none';
  const gross = Math.max(0, Math.round(Number(bill.amount) || 0));
  const reimb = getBillReimbursedCents(bill);
  if (reimb <= 0) return 'none';
  if (gross > 0 && reimb >= gross) return 'full';
  return 'partial';
}
