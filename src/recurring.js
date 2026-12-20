// Recurring bills engine (monthly / quarterly / yearly) with strict
// month-end clamping and idempotent `ruleId + billingPeriod` bill IDs.

/** Return number of days in given 1-based month (1..12) of year */
export function daysInMonth(year, month1) {
  return new Date(year, month1, 0).getDate();
}

/** Format YYYY-MM-DD */
export function formatDateYMD(year, month1, day) {
  return (
    String(year) +
    '-' +
    String(month1).padStart(2, '0') +
    '-' +
    String(day).padStart(2, '0')
  );
}

/** Parse YYYY-MM-DD -> { y, m, d } */
export function parseYMD(str) {
  const m = String(str || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return { y: parseInt(m[1], 10), m: parseInt(m[2], 10), d: parseInt(m[3], 10) };
}

/** Clamp dayOfMonth (1..31) to the valid last day of (year, month1) */
export function clampBillingDay(year, month1, dayOfMonth) {
  const max = daysInMonth(year, month1);
  return Math.min(Math.max(1, parseInt(dayOfMonth, 10) || 1), max);
}

/** Return period key string for a rule instance */
export function getBillingPeriodKey(rule, year, month1) {
  if (rule.cycle === 'yearly') return String(year);
  if (rule.cycle === 'quarterly') {
    const q = Math.floor((month1 - 1) / 3) + 1;
    return `${year}-Q${q}`;
  }
  return `${year}-${String(month1).padStart(2, '0')}`;
}

/** Deterministic idempotent bill ID for a rule + billingPeriod */
export function getRecurringBillId(ruleId, periodKey) {
  return `r:${ruleId}:${periodKey}`;
}

/** Month step for cycle */
function cycleStep(cycle) {
  if (cycle === 'yearly') return 12;
  if (cycle === 'quarterly') return 3;
  return 1;
}

/**
 * Compute all due (date, periodKey) occurrences for a rule between startDate and upToDate (inclusive).
 */
export function computeDueOccurrences(rule, upToDateStr) {
  if (!rule || rule.deletedAt || rule.status !== 'active') return [];
  const start = parseYMD(rule.startDate);
  const end = parseYMD(upToDateStr);
  if (!start || !end) return [];

  const step = cycleStep(rule.cycle);
  const results = [];
  let y = start.y;
  let m = start.m;

  // Safety cap: max 120 periods per check (10 years monthly)
  for (let i = 0; i < 120; i++) {
    const day = clampBillingDay(y, m, rule.dayOfMonth || start.d);
    const occDate = formatDateYMD(y, m, day);
    if (occDate > upToDateStr) break;
    if (occDate >= rule.startDate) {
      results.push({
        date: occDate,
        periodKey: getBillingPeriodKey(rule, y, m),
      });
    }
    m += step;
    while (m > 12) {
      m -= 12;
      y += 1;
    }
  }
  return results;
}

/**
 * Compute the next upcoming billing date >= fromDateStr for display.
 */
export function computeNextOccurrence(rule, fromDateStr) {
  if (!rule || rule.deletedAt || rule.status !== 'active') return null;
  const start = parseYMD(rule.startDate);
  if (!start) return null;
  const step = cycleStep(rule.cycle);
  let y = start.y;
  let m = start.m;
  for (let i = 0; i < 240; i++) {
    const day = clampBillingDay(y, m, rule.dayOfMonth || start.d);
    const occDate = formatDateYMD(y, m, day);
    if (occDate >= rule.startDate && occDate >= fromDateStr) {
      return occDate;
    }
    m += step;
    while (m > 12) {
      m -= 12;
      y += 1;
    }
  }
  return null;
}

/** Convert a rule's amount to monthly equivalent in integer cents */
export function monthlyEquivalentCents(rule) {
  if (!rule || rule.deletedAt || rule.status !== 'active' || rule.type !== 'expense') return 0;
  const amt = Math.round(Number(rule.amount) || 0);
  if (rule.cycle === 'yearly') return Math.round(amt / 12);
  if (rule.cycle === 'quarterly') return Math.round(amt / 3);
  return amt;
}

/**
 * Generate missing bills for all active recurring rules up to today.
 * Returns array of newly created bill objects (idempotent: skips if billId already exists,
 * even if soft-deleted, so deleted auto-bills don't silently respawn).
 */
export function generateDueRecurringBills(rules, existingBills, todayStr, nowMs = Date.now()) {
  const existingIds = new Set(existingBills.map((b) => b.id));
  const existingRulePeriods = new Set(
    existingBills
      .filter((b) => b.ruleId && b.billingPeriod)
      .map((b) => `${b.ruleId}::${b.billingPeriod}`)
  );

  const created = [];
  for (const rule of rules || []) {
    if (!rule || rule.deletedAt || rule.status !== 'active') continue;
    const due = computeDueOccurrences(rule, todayStr);
    for (const occ of due) {
      const id = getRecurringBillId(rule.id, occ.periodKey);
      const rpKey = `${rule.id}::${occ.periodKey}`;
      if (existingIds.has(id) || existingRulePeriods.has(rpKey)) continue;
      existingIds.add(id);
      existingRulePeriods.add(rpKey);
      created.push({
        id,
        type: rule.type || 'expense',
        amount: Math.round(Number(rule.amount) || 0),
        categoryId: rule.categoryId,
        date: occ.date,
        time: '09:00',
        note: rule.note ? `${rule.name} · ${rule.note}` : `${rule.name}（定期自动入账）`,
        ruleId: rule.id,
        billingPeriod: occ.periodKey,
        createdAt: nowMs,
        updatedAt: nowMs,
        deletedAt: null,
      });
    }
  }
  return created;
}
