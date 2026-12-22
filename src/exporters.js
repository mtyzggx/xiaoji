// Multi-format exporter: UTF-8 BOM CSV, Excel (.xlsx), platform templates
// (钱迹 / 鲨鱼记账 / 一木记账), and full lossless JSON backup.
import { centsToPlainYuan, getBillReimbursedCents, getBillNetCents } from './money.js';
import { resolveCategoryDisplay } from './categories.js';
import { ensureXLSX } from './importers.js';
import { getExportablePayload } from './store.js';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

function csvCell(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function rowsToCSVWithBOM(headers, rows) {
  const lines = [headers.map(csvCell).join(',')];
  for (const r of rows) {
    lines.push(r.map(csvCell).join(','));
  }
  return '\uFEFF' + lines.join('\r\n');
}

export function filterBillsByRange(bills, fromDate, toDate) {
  return (bills || []).filter((b) => {
    if (b.deletedAt) return false;
    if (fromDate && b.date < fromDate) return false;
    if (toDate && b.date > toDate) return false;
    return true;
  });
}

/** Format presets matching mainstream Chinese bookkeeping apps */
export const EXPORT_TEMPLATES = {
  standard: {
    label: '通用标准 CSV（UTF-8 BOM）',
    headers: ['日期', '时间', '收支类型', '一级分类', '二级分类', '金额', '报销抵扣', '净支出', '备注'],
    mapRow: (b, disp) => {
      const reimb = getBillReimbursedCents(b);
      return [
        b.date,
        b.time || '12:00',
        b.type === 'income' ? '收入' : '支出',
        disp.parentName,
        disp.childName,
        centsToPlainYuan(b.amount),
        b.type === 'expense' && reimb > 0 ? centsToPlainYuan(reimb) : '0.00',
        centsToPlainYuan(getBillNetCents(b)),
        b.note || '',
      ];
    },
  },
  qianji: {
    label: '钱迹兼容模板（CSV）',
    headers: ['时间', '分类', '二级分类', '类型', '金额', '币种', '账户1', '账户2', '备注'],
    mapRow: (b, disp) => [
      `${b.date} ${b.time || '12:00'}:00`,
      disp.parentName,
      disp.childName,
      b.type === 'income' ? '收入' : '支出',
      centsToPlainYuan(b.amount),
      'CNY',
      '默认账户',
      '',
      b.note || '',
    ],
  },
  shayu: {
    label: '鲨鱼记账兼容模板（CSV）',
    headers: ['日期', '类型', '类别', '金额', '备注'],
    mapRow: (b, disp) => [
      b.date,
      b.type === 'income' ? '收入' : '支出',
      disp.childName || disp.parentName,
      centsToPlainYuan(b.amount),
      b.note || '',
    ],
  },
  yimu: {
    label: '一木记账兼容模板（CSV）',
    headers: ['日期', '收支类型', '类别', '子类别', '金额', '账本', '备注'],
    mapRow: (b, disp) => [
      `${b.date} ${b.time || '12:00'}`,
      b.type === 'income' ? '收入' : '支出',
      disp.parentName,
      disp.childName,
      centsToPlainYuan(b.amount),
      '小记',
      b.note || '',
    ],
  },
};

export function exportCSV(bills, categories, templateKey = 'standard', suffix = 'all') {
  const tpl = EXPORT_TEMPLATES[templateKey] || EXPORT_TEMPLATES.standard;
  const rows = bills.map((b) => tpl.mapRow(b, resolveCategoryDisplay(categories, b.categoryId)));
  const csv = rowsToCSVWithBOM(tpl.headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `xiaoji-${templateKey}-${suffix}.csv`);
}

export async function exportXLSX(bills, categories, suffix = 'all') {
  const XLSX = await ensureXLSX();
  const tpl = EXPORT_TEMPLATES.standard;
  const data = [
    tpl.headers,
    ...bills.map((b) => {
      const disp = resolveCategoryDisplay(categories, b.categoryId);
      const reimb = getBillReimbursedCents(b);
      return [
        b.date,
        b.time || '12:00',
        b.type === 'income' ? '收入' : '支出',
        disp.parentName,
        disp.childName,
        Number(centsToPlainYuan(b.amount)),
        b.type === 'expense' && reimb > 0 ? Number(centsToPlainYuan(reimb)) : 0,
        Number(centsToPlainYuan(getBillNetCents(b))),
        b.note || '',
      ];
    }),
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 12 }, { wch: 8 }, { wch: 8 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 28 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '小记明细');
  XLSX.writeFile(wb, `xiaoji-export-${suffix}.xlsx`);
}

export function exportFullJSONBackup() {
  const payload = getExportablePayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `xiaoji-backup-${stamp}.json`);
}
