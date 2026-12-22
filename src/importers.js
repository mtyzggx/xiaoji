// Cross-platform bill importer: WeChat, Alipay (GBK/GB18030), 钱迹, 鲨鱼, 一木, Timi, generic CSV/XLSX/XLS, xiaoji JSON.
import { parseToCents } from './money.js';
import { getTopCategories, getChildCategories } from './categories.js';

let xlsxLoading = null;

export async function ensureXLSX() {
  if (window.XLSX) return window.XLSX;
  if (xlsxLoading) return xlsxLoading;
  xlsxLoading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = './vendor/xlsx.full.min.js';
    s.onload = () => (window.XLSX ? resolve(window.XLSX) : reject(new Error('XLSX 加载失败')));
    s.onerror = () => reject(new Error('无法加载表格解析组件'));
    document.head.appendChild(s);
  });
  return xlsxLoading;
}

/** Robust RFC4180 CSV parser returning string[][] */
export function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (s[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

/** Decode ArrayBuffer trying UTF-8 first, falling back to GB18030 if replacement chars appear */
export function decodeTextSmart(buffer) {
  try {
    const utf8 = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return { text: utf8, encoding: 'UTF-8' };
  } catch {
    try {
      const gbk = new TextDecoder('gb18030').decode(buffer);
      return { text: gbk, encoding: 'GB18030' };
    } catch {
      const fallback = new TextDecoder('utf-8').decode(buffer);
      return { text: fallback, encoding: 'UTF-8' };
    }
  }
}

/** Simple deterministic fingerprint hash */
export function makeFingerprint(parts) {
  const s = parts.join('|');
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 'fp_' + (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
}

/** Normalize date/time cell from string or Excel serial */
function normalizeDateTime(raw) {
  if (raw === null || raw === undefined) return { date: '', time: '12:00' };
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    // Excel serial date
    const utcDays = Math.floor(raw - 25569);
    const utcVal = utcDays * 86400;
    const d = new Date(utcVal * 1000);
    const date = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    const frac = raw - Math.floor(raw);
    const mins = Math.round(frac * 1440);
    const time = `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    return { date, time };
  }
  const s = String(raw).trim().replace(/\//g, '-').replace(/年|月/g, '-').replace(/日/g, '');
  const m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?/);
  if (!m) return { date: '', time: '12:00' };
  const date = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  const time = m[4] ? `${m[4].padStart(2, '0')}:${m[5].padStart(2, '0')}` : '12:00';
  return { date, time };
}

// Built-in keyword -> category name matching rules
const KEYWORD_RULES = {
  expense: [
    { kw: ['星巴克', '瑞幸', '喜茶', '奈雪', '蜜雪', '茶百道', '霸王茶姬', '咖啡', '奶茶', '饮品', 'luckin', 'starbucks', '一点点'], cat: '咖啡饮品' },
    { kw: ['早餐', '包子', '豆浆', '油条', '煎饼', '麦当劳早餐', '肯德基早餐', '面包', '烘焙', '好利来', '早点'], cat: '早餐' },
    { kw: ['外卖', '美团外卖', '饿了么', '聚餐', '火锅', '烧烤', '海底捞', '串串', '食堂'], cat: '外卖聚餐' },
    { kw: ['零食', '水果', '百果园', '鲜丰', '蛋糕', '甜品', '三只松鼠', '良品铺子'], cat: '零食水果' },
    { kw: ['餐厅', '饭店', '面馆', '快餐', '肯德基', '麦当劳', '汉堡', '沙县', '兰州', '餐饮', '午餐', '晚餐', '吃饭', '美食', '米线', '烤肉', '寿司'], cat: '餐饮' },
    { kw: ['地铁', '公交', '一卡通', '通卡', '轨道交通'], cat: '地铁公交' },
    { kw: ['滴滴', '打车', '高德打车', '花小猪', '出租车', 'T3', '曹操', '首汽', '网约车', '哈啰顺风'], cat: '打车出行' },
    { kw: ['加油', '中石化', '中石油', '停车', '高速', 'ETC', '充电桩'], cat: '加油停车' },
    { kw: ['12306', '铁路', '高铁', '机票', '携程', '飞猪', '去哪儿', '航空', '东航', '国航', '南航'], cat: '高铁机票' },
    { kw: ['房租', '租金', '物业', '自如', '链家', '蛋壳', '公寓'], cat: '房租物业' },
    { kw: ['电费', '水费', '燃气', '天然气', '国家电网', '南方电网', '暖气'], cat: '水电燃气' },
    { kw: ['话费', '移动', '联通', '电信', '宽带', '流量', '充值'], cat: '话费宽带' },
    { kw: ['超市', '永辉', '盒马', '沃尔玛', '大润发', '山姆', '便利店', '7-11', '全家', '罗森', '美宜佳', '屈臣氏', '日用', '百货', '拼多多', '淘宝', '天猫', '京东'], cat: '日用百货' },
    { kw: ['优衣库', 'ZARA', '衣服', '服饰', '鞋', '包', 'Nike', 'Adidas', '森马', '海澜'], cat: '服饰鞋包' },
    { kw: ['美妆', '护肤', '面膜', '口红', '丝芙兰', '化妆品', '洗面奶'], cat: '美妆护肤' },
    { kw: ['苹果', 'Apple', '华为', '小米', '手机', '电脑', 'MacBook', 'iPad', '数码'], cat: '手机电脑' },
    { kw: ['耳机', '键盘', '鼠标', '充电器', '数据线', '外设'], cat: '配件外设' },
    { kw: ['爱奇艺', '腾讯视频', '优酷', 'B站', '哔哩哔哩', '网易云', 'QQ音乐', 'Spotify', 'Netflix', 'YouTube', '会员', 'VIP'], cat: '影音音乐' },
    { kw: ['iCloud', '百度网盘', '阿里云盘', 'Notion', 'ChatGPT', 'OpenAI', 'Claude', '软件', 'App Store', '订阅', '续费', '云盘'], cat: '软件云盘' },
    { kw: ['医院', '挂号', '诊所', '体检', '就医', '牙科', '口腔', '门诊'], cat: '看病就医' },
    { kw: ['药店', '药房', '大药房', '益丰', '老百姓', '感冒', '保健', '维生素'], cat: '药品保健' },
    { kw: ['健身', 'Keep', '瑜伽', '游泳', '私教', '健身房'], cat: '健身课程' },
    { kw: ['电影', '猫眼', '淘票票', '万达影城', '演出', '话剧', '音乐节'], cat: '电影演出' },
    { kw: ['游戏', 'Steam', 'Nintendo', 'Switch', 'PlayStation', '王者', '原神', '泡泡玛特', '盲盒'], cat: '游戏潮玩' },
    { kw: ['书店', '图书', '当当', '得到', '课程', '学费', '考试', '报名', '培训'], cat: '书籍课程' },
    { kw: ['酒店', '民宿', '华住', '全季', '亚朵', '如家', '汉庭', '希尔顿'], cat: '酒店住宿' },
    { kw: ['门票', '景区', '迪士尼', '环球影城', '博物馆', '公园'], cat: '门票游玩' },
    { kw: ['猫粮', '狗粮', '宠物', '猫砂', '动物医院'], cat: '宠物' },
    { kw: ['红包', '礼金', '随礼', '份子钱', '转账给'], cat: '红包礼金' },
  ],
  income: [
    { kw: ['工资', '薪资', '代发', '发薪'], cat: '工资' },
    { kw: ['奖金', '年终奖', '绩效', '奖励'], cat: '奖金' },
    { kw: ['理财', '余额宝', '分红', '利息', '基金', '股票', '收益'], cat: '理财' },
    { kw: ['兼职', '稿费', '外包', '劳务'], cat: '兼职' },
    { kw: ['红包', '转账'], cat: '红包' },
    { kw: ['退款', '退货', '返现', '理赔'], cat: '退款' },
  ],
};

function findCategoryIdByName(categories, type, targetName) {
  const list = categories[type] || [];
  const exact = list.find((c) => !c.deletedAt && c.name === targetName);
  if (exact) return exact.id;
  const fuzzy = list.find((c) => !c.deletedAt && (c.name.includes(targetName) || targetName.includes(c.name)));
  if (fuzzy) return fuzzy.id;
  return null;
}

export function matchCategoryAuto(categories, type, rawCatName, textForKw) {
  // 1. Try direct name match from source category column
  if (rawCatName) {
    const cleaned = String(rawCatName).replace(/[\/\\·>-]+/g, ' ').trim();
    const parts = cleaned.split(/\s+/).reverse(); // prefer child name first
    for (const p of parts) {
      if (!p) continue;
      const hit = findCategoryIdByName(categories, type, p);
      if (hit) return hit;
    }
  }
  // 2. Try keyword rules
  const hay = `${rawCatName || ''} ${textForKw || ''}`.toLowerCase();
  const rules = KEYWORD_RULES[type] || [];
  for (const r of rules) {
    if (r.kw.some((k) => hay.includes(k.toLowerCase()))) {
      const hit = findCategoryIdByName(categories, type, r.cat);
      if (hit) return hit;
    }
  }
  // 3. Fallback to 其他
  return (
    findCategoryIdByName(categories, type, '其他') ||
    (getTopCategories(categories, type)[0]?.id) ||
    (type === 'expense' ? 'exp_other' : 'inc_other')
  );
}

/**
 * Parse rows (string[][]) into standardized preview items with platform detection.
 */
function parseTableRows(rows, categories, existingFingerprints) {
  if (!rows || !rows.length) {
    return { platform: '未知', items: [], skippedCount: 0 };
  }

  // Locate header row (skip preamble lines common in WeChat / Alipay)
  let headerIdx = -1;
  let platform = '通用表格';
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const line = rows[i].join('|');
    if (line.includes('交易时间') && line.includes('交易对方') && line.includes('收/支')) {
      headerIdx = i;
      platform = line.includes('商品名称') || line.includes('交易单号') ? '微信账单' : '支付宝账单';
      if (line.includes('商品说明') || line.includes('商家订单号') || line.includes('交易分类')) {
        platform = '支付宝账单';
      }
      break;
    }
    if ((line.includes('交易号') || line.includes('交易创建时间')) && line.includes('金额')) {
      headerIdx = i;
      platform = '支付宝账单';
      break;
    }
    if (line.includes('分类') && line.includes('金额') && (line.includes('时间') || line.includes('日期'))) {
      headerIdx = i;
      if (line.includes('二级分类')) platform = '钱迹 / 兼容模板';
      else if (line.includes('子类别') || line.includes('账本')) platform = '一木记账';
      else if (line.includes('类别') && line.includes('备注')) platform = '鲨鱼记账';
      else platform = '通用表格';
      break;
    }
    if (line.includes('类别') && line.includes('金额') && (line.includes('时间') || line.includes('日期'))) {
      headerIdx = i;
      platform = '鲨鱼记账 / 通用';
      break;
    }
  }

  if (headerIdx === -1) {
    headerIdx = 0;
  }

  const headers = rows[headerIdx].map((h) => String(h || '').replace(/\s+/g, '').replace(/[()（）]/g, ''));
  const colIdx = (...candidates) => {
    for (const c of candidates) {
      const exact = headers.findIndex((h) => h === c);
      if (exact !== -1) return exact;
    }
    for (const c of candidates) {
      const idx = headers.findIndex((h) => h.includes(c));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const iDate = colIdx('交易时间', '交易创建时间', '日期时间', '日期', '时间');
  const iType = colIdx('收/支', '收支类型', '类型', '交易类型', '收支');
  const iAmt = colIdx('金额元', '金额', '实付金额', '金额(元)');
  const iReimb = colIdx('报销抵扣', '报销金额', '医保抵扣', '抵扣金额');
  const iCat = colIdx('一级分类', '交易分类', '分类', '类别', '主类别');
  const iSubCat = colIdx('二级分类', '子分类', '子类别');
  const iPeer = colIdx('交易对方', '对方', '商户', '商家');
  const iGoods = colIdx('商品说明', '商品名称', '商品', '名称', '账单名称');
  const iNote = colIdx('备注', '说明', '描述');
  const iStatus = colIdx('当前状态', '交易状态', '状态');
  const iTxnId = colIdx('交易单号', '交易号', '订单号', '商户单号');

  const items = [];
  let skippedCount = 0;

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((c) => !String(c || '').trim())) continue;
    const get = (i) => (i >= 0 && row[i] !== undefined ? String(row[i]).trim() : '');

    const rawDate = get(iDate);
    const { date, time } = normalizeDateTime(rawDate);
    if (!date) {
      skippedCount++;
      continue;
    }

    const rawAmt = get(iAmt);
    const parsedCents = parseToCents(rawAmt);
    if (parsedCents === null || parsedCents === 0) {
      skippedCount++;
      continue;
    }

    const rawType = get(iType);
    const status = get(iStatus);
    const isNeutral =
      rawType.includes('不计收支') ||
      rawType.includes('中性') ||
      rawType === '/' ||
      status.includes('交易关闭') ||
      status.includes('已关闭') ||
      status.includes('已全额退款');

    let type = 'expense';
    if (rawType.includes('收入') || rawType.includes('收款') || rawType.toLowerCase() === 'income') {
      type = 'income';
    } else if (rawType.includes('支出') || rawType.includes('付款') || rawType.toLowerCase() === 'expense') {
      type = 'expense';
    } else if (parsedCents > 0 && rawType === '') {
      type = 'expense';
    }

    const amount = Math.abs(parsedCents);
    let reimbursedAmount = 0;
    if (type === 'expense' && iReimb >= 0) {
      const rCents = parseToCents(get(iReimb));
      if (rCents && rCents > 0) reimbursedAmount = Math.min(amount, rCents);
    }
    const rawCat = [get(iCat), get(iSubCat)].filter(Boolean).join(' / ');
    const peer = get(iPeer);
    const goods = get(iGoods);
    const noteRaw = get(iNote);
    const note = [peer, goods && goods !== '/' ? goods : '', noteRaw && noteRaw !== '/' ? noteRaw : '']
      .filter(Boolean)
      .join(' · ')
      .slice(0, 120);

    const txnId = get(iTxnId).replace(/\t/g, '').trim();
    const fingerprint = txnId && txnId.length > 5
      ? `txn_${txnId}`
      : makeFingerprint([date, time, type, String(amount), note]);
    const duplicate = existingFingerprints.has(fingerprint);

    const categoryId = matchCategoryAuto(categories, type, rawCat, note);

    items.push({
      id: `imp_${r}`,
      date,
      time,
      type,
      amount,
      ...(reimbursedAmount > 0 ? { reimbursedAmount } : {}),
      categoryId,
      rawCat,
      note,
      fingerprint,
      duplicate,
      isNeutral,
      selected: !duplicate && !isNeutral,
    });
  }

  return { platform, items, skippedCount };
}

/**
 * Parse an uploaded File object (.csv / .xlsx / .xls / .json).
 */
export async function parseImportFile(file, categories, existingBills = []) {
  const name = file.name.toLowerCase();
  const existingFingerprints = new Set();
  for (const b of existingBills) {
    if (b.fingerprint) existingFingerprints.add(b.fingerprint);
    else {
      existingFingerprints.add(makeFingerprint([b.date, b.time || '12:00', b.type, String(b.amount), b.note || '']));
    }
  }

  if (name.endsWith('.json')) {
    const text = await file.text();
    const data = JSON.parse(text);
    if (data && Array.isArray(data.bills) && data.categories) {
      return { kind: 'backup', platform: '小记 JSON 备份', backupPayload: data, items: [] };
    }
    throw new Error('无法识别的 JSON 备份格式');
  }

  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    const buf = await file.arrayBuffer();
    const { text, encoding } = decodeTextSmart(buf);
    const rows = parseCSV(text);
    const parsed = parseTableRows(rows, categories, existingFingerprints);
    return { kind: 'table', encoding, ...parsed };
  }

  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    const XLSX = await ensureXLSX();
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    const ws = wb.Sheets[firstSheet];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    const parsed = parseTableRows(rows, categories, existingFingerprints);
    return { kind: 'table', encoding: 'XLSX', ...parsed };
  }

  throw new Error('仅支持 .csv / .xlsx / .xls / .json 文件');
}
