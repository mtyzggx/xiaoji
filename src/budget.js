// Monthly budget calculation: total budget + per-category (L1 aggregates L2).
import { getCategoryFamilyIds, resolveCategoryDisplay } from './categories.js';
import { getBillNetCents } from './money.js';

/** Get YYYY-MM string from Date or YYYY-MM-DD */
export function toMonthKey(dateOrStr) {
  if (typeof dateOrStr === 'string') return dateOrStr.slice(0, 7);
  const y = dateOrStr.getFullYear();
  const m = String(dateOrStr.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/** Compute remaining days in month including today (min 1) */
export function remainingDaysInMonth(monthKey, todayStr) {
  const [y, m] = monthKey.split('-').map(Number);
  const totalDays = new Date(y, m, 0).getDate();
  if (todayStr.slice(0, 7) !== monthKey) {
    return todayStr < monthKey ? totalDays : 0;
  }
  const todayDay = parseInt(todayStr.slice(8, 10), 10);
  return Math.max(1, totalDays - todayDay + 1);
}

/**
 * Compute full budget status for a given monthKey (YYYY-MM).
 */
export function computeBudgetStatus(bills, categories, budgets, monthKey, todayStr) {
  const monthExpenseBills = (bills || []).filter(
    (b) => !b.deletedAt && b.type === 'expense' && (b.date || '').startsWith(monthKey)
  );
  const totalSpent = monthExpenseBills.reduce((s, b) => s + getBillNetCents(b), 0);
  const totalLimit = Math.round(Number(budgets?.monthlyTotal) || 0);
  const daysLeft = remainingDaysInMonth(monthKey, todayStr);
  const totalRemaining = totalLimit - totalSpent;
  const totalDaily = daysLeft > 0 ? Math.max(0, Math.floor(totalRemaining / daysLeft)) : 0;
  const totalRatio = totalLimit > 0 ? totalSpent / totalLimit : 0;

  const catLimits = budgets?.categories || {};
  const catItems = [];

  for (const [catId, rawLimit] of Object.entries(catLimits)) {
    const limit = Math.round(Number(rawLimit) || 0);
    if (limit <= 0) continue;
    const cat = (categories.expense || []).find((c) => c.id === catId && !c.deletedAt);
    if (!cat) continue;
    const familyIds = cat.parentId
      ? new Set([cat.id])
      : getCategoryFamilyIds(categories, 'expense', cat.id);
    const spent = monthExpenseBills
      .filter((b) => familyIds.has(b.categoryId))
      .reduce((s, b) => s + getBillNetCents(b), 0);
    const disp = resolveCategoryDisplay(categories, catId);
    catItems.push({
      categoryId: catId,
      name: disp.fullName,
      shortName: cat.name,
      isChild: Boolean(cat.parentId),
      color: disp.color,
      icon: disp.icon,
      limit,
      spent,
      remaining: limit - spent,
      ratio: spent / limit,
      over: spent > limit,
      overAmount: Math.max(0, spent - limit),
    });
  }

  catItems.sort((a, b) => b.ratio - a.ratio);

  return {
    monthKey,
    totalLimit,
    totalSpent,
    totalRemaining,
    totalDaily,
    totalRatio,
    totalOver: totalLimit > 0 && totalSpent > totalLimit,
    totalOverAmount: totalLimit > 0 ? Math.max(0, totalSpent - totalLimit) : 0,
    daysLeft,
    categories: catItems,
    anyOver: (totalLimit > 0 && totalSpent > totalLimit) || catItems.some((i) => i.over),
  };
}

/**
 * Check if saving a bill triggers or continues overspending.
 * Returns array of concise alert objects { label, overAmount }.
 */
export function checkOverspendAfterSave(bill, bills, categories, budgets, todayStr) {
  if (!bill || bill.type !== 'expense' || getBillNetCents(bill) <= 0) return [];
  const monthKey = (bill.date || todayStr).slice(0, 7);
  const status = computeBudgetStatus(bills, categories, budgets, monthKey, todayStr);
  const alerts = [];
  if (status.totalOver) {
    alerts.push({
      scope: 'total',
      label: monthKey === todayStr.slice(0, 7) ? '本月总预算' : `${monthKey} 总预算`,
      overAmount: status.totalOverAmount,
    });
  }
  const billCatDisp = resolveCategoryDisplay(categories, bill.categoryId);
  for (const item of status.categories) {
    if (!item.over) continue;
    const hit =
      item.categoryId === bill.categoryId ||
      (!item.isChild && item.categoryId === billCatDisp.parentId);
    if (hit) {
      alerts.push({
        scope: 'category',
        label: `「${item.shortName}」预算`,
        overAmount: item.overAmount,
      });
    }
  }
  return alerts;
}
