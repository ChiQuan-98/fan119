import type {
  AppSettings,
  BootstrapData,
  Category,
  Expense,
  ExpenseDraftInput,
  ReceiptImageData,
  SettleUpInput,
  TemplateItem,
  UserSlot,
} from '../types';
import { getTodayISO } from '../utils/format';

const STORAGE_KEY = 'quan_fang_demo_store_v1';

interface DemoStore {
  activeUserSlot: UserSlot;
  settings: AppSettings;
  categories: Category[];
  templates: TemplateItem[];
  expenses: Expense[];
  receipts: Record<string, { fileName: string; dataUrl: string }>;
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createSampleReceiptSvgDataUrl(title: string, amountText: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="720" viewBox="0 0 540 720">
    <rect width="540" height="720" fill="#f8fafc"/>
    <rect x="40" y="36" width="460" height="648" rx="16" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
    <text x="270" y="108" text-anchor="middle" font-family="sans-serif" font-size="28" font-weight="700" fill="#0f172a">電子發票 / 收據示意圖</text>
    <text x="270" y="150" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#64748b">Google Drive / Quan&amp;Fang 資料夾</text>
    <line x1="80" y1="185" x2="460" y2="185" stroke="#cbd5e1" stroke-dasharray="6 6" stroke-width="2"/>
    <text x="88" y="250" font-family="sans-serif" font-size="22" fill="#334155">品項：${title}</text>
    <text x="88" y="305" font-family="sans-serif" font-size="22" fill="#334155">金額：${amountText}</text>
    <text x="88" y="360" font-family="sans-serif" font-size="18" fill="#64748b">日期：${daysAgo(1)}</text>
    <line x1="80" y1="420" x2="460" y2="420" stroke="#cbd5e1" stroke-dasharray="6 6" stroke-width="2"/>
    <rect x="110" y="470" width="320" height="120" rx="12" fill="#eff6ff"/>
    <text x="270" y="525" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="600" fill="#1d4ed8">Demo 預覽模式範例收據</text>
    <text x="270" y="558" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#3b82f6">正式環境會私密儲存於您的 Google Drive</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildInitialDemoStore(): DemoStore {
  const nowIso = new Date().toISOString();
  const sampleReceiptId = 'demo_receipt_costco';

  return {
    activeUserSlot: 'A',
    settings: {
      appTitle: '銓 & 芳 雲端分帳',
      userAName: '銓',
      userBName: '芳',
      userAPaymentInfo: '台新銀行 (812) 2888-10-00123456\nLINE Pay 轉帳也可',
      userBPaymentInfo: '國泰世華 (013) 001-50-123456-7',
      roundingMode: 'one_decimal',
    },
    categories: [
      { id: 'food', name: '餐飲美食', icon: 'Utensils', color: '#f97316', sortOrder: 1 },
      { id: 'grocery', name: '採買日用', icon: 'ShoppingBag', color: '#10b981', sortOrder: 2 },
      { id: 'transport', name: '交通油錢', icon: 'Car', color: '#3b82f6', sortOrder: 3 },
      { id: 'housing', name: '居家水電', icon: 'Home', color: '#8b5cf6', sortOrder: 4 },
      { id: 'dating', name: '娛樂約會', icon: 'Heart', color: '#ec4899', sortOrder: 5 },
      { id: 'travel', name: '旅遊住宿', icon: 'Plane', color: '#06b6d4', sortOrder: 6 },
      { id: 'medical', name: '醫療保健', icon: 'Stethoscope', color: '#ef4444', sortOrder: 7 },
      { id: 'other', name: '其他雜支', icon: 'Tag', color: '#64748b', sortOrder: 8 },
    ],
    templates: [
      {
        id: 'tpl_rent',
        title: '每月房租',
        category: 'housing',
        defaultAmount: 18000,
        currency: 'TWD',
        defaultPayer: 'self',
        splitType: 'equal',
        note: '每月固定房租',
        sortOrder: 1,
      },
      {
        id: 'tpl_costco',
        title: '好市多採買',
        category: 'grocery',
        defaultAmount: 0,
        currency: 'TWD',
        defaultPayer: 'self',
        splitType: 'equal',
        note: '',
        sortOrder: 2,
      },
      {
        id: 'tpl_netflix',
        title: 'Netflix 訂閱',
        category: 'dating',
        defaultAmount: 390,
        currency: 'TWD',
        defaultPayer: 'A',
        splitType: 'equal',
        note: '每月自動扣款',
        sortOrder: 3,
      },
      {
        id: 'tpl_gas',
        title: '汽車加油',
        category: 'transport',
        defaultAmount: 1200,
        currency: 'TWD',
        defaultPayer: 'self',
        splitType: 'equal',
        note: '',
        sortOrder: 4,
      },
    ],
    expenses: [
      {
        id: 'exp_demo_1',
        type: 'expense',
        date: daysAgo(1),
        title: '好市多週末採買',
        category: 'grocery',
        currency: 'TWD',
        originalAmount: 2801,
        exchangeRate: 1,
        amountTWD: 2801,
        payer: 'B',
        splitType: 'equal',
        shareA: 1400.5,
        shareB: 1400.5,
        status: 'unsettled',
        settlementBatchId: '',
        note: '鮮奶、雞胸肉、衛生紙',
        receiptFileId: sampleReceiptId,
        createdBy: 'B',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'exp_demo_2',
        type: 'expense',
        date: daysAgo(2),
        title: '居酒屋晚餐',
        category: 'food',
        currency: 'TWD',
        originalAmount: 1680,
        exchangeRate: 1,
        amountTWD: 1680,
        payer: 'A',
        splitType: 'equal',
        shareA: 840,
        shareB: 840,
        status: 'unsettled',
        settlementBatchId: '',
        note: '週五聚餐',
        receiptFileId: '',
        createdBy: 'A',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'exp_demo_3',
        type: 'expense',
        date: daysAgo(3),
        title: '日本藥妝網購',
        category: 'travel',
        currency: 'JPY',
        originalAmount: 12000,
        exchangeRate: 0.21,
        amountTWD: 2520,
        payer: 'A',
        splitType: 'custom_ratio',
        shareA: 1008,
        shareB: 1512,
        status: 'unsettled',
        settlementBatchId: '',
        note: '40% / 60% 分攤（匯率 0.21）',
        receiptFileId: '',
        createdBy: 'A',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'exp_demo_old_1',
        type: 'expense',
        date: daysAgo(14),
        title: '水電瓦斯費',
        category: 'housing',
        currency: 'TWD',
        originalAmount: 2902,
        exchangeRate: 1,
        amountTWD: 2902,
        payer: 'A',
        splitType: 'equal',
        shareA: 1451,
        shareB: 1451,
        status: 'settled',
        settlementBatchId: 'stl_demo_1',
        note: '上期帳單',
        receiptFileId: '',
        createdBy: 'A',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'stl_demo_1',
        type: 'settlement',
        date: daysAgo(12),
        title: '帳務結清歸零',
        category: 'settlement',
        currency: 'TWD',
        originalAmount: 1451,
        exchangeRate: 1,
        amountTWD: 1451,
        payer: 'B',
        splitType: 'settlement',
        shareA: 0,
        shareB: 1451,
        status: 'settled',
        settlementBatchId: 'stl_demo_1',
        note: 'LINE Pay 轉帳結清',
        receiptFileId: '',
        createdBy: 'B',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'exp_demo_prev_month',
        type: 'expense',
        date: daysAgo(35),
        title: '上月汽車加油與保養',
        category: 'transport',
        currency: 'TWD',
        originalAmount: 3600,
        exchangeRate: 1,
        amountTWD: 3600,
        payer: 'A',
        splitType: 'equal',
        shareA: 1800,
        shareB: 1800,
        status: 'settled',
        settlementBatchId: 'stl_demo_prev',
        note: '',
        receiptFileId: '',
        createdBy: 'A',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    receipts: {
      [sampleReceiptId]: {
        fileName: `${daysAgo(1)}_好市多週末採買.svg`,
        dataUrl: createSampleReceiptSvgDataUrl('好市多週末採買', 'NT$2,801'),
      },
    },
  };
}

function loadStore(): DemoStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoStore;
    }
  } catch {
    // ignore storage errors
  }
  const initial = buildInitialDemoStore();
  saveStore(initial);
  return initial;
}

function saveStore(store: DemoStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors in demo mode
  }
}

function genId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export const mockApi = {
  resetDemo(): void {
    localStorage.removeItem(STORAGE_KEY);
  },

  switchDemoUser(slot: UserSlot): void {
    const store = loadStore();
    store.activeUserSlot = slot;
    saveStore(store);
  },

  async bootstrap(): Promise<BootstrapData> {
    const store = loadStore();
    const slot = store.activeUserSlot;
    return {
      currentUser: {
        slot,
        email: slot === 'A' ? 'quan.demo@gmail.com' : 'fang.demo@gmail.com',
        name: slot === 'A' ? store.settings.userAName : store.settings.userBName,
      },
      spreadsheetUrl: 'https://docs.google.com/spreadsheets/',
      receiptFolderName: 'Quan&Fang',
      settings: store.settings,
      categories: store.categories,
      templates: store.templates,
      expenses: store.expenses,
    };
  },

  async addExpense(input: ExpenseDraftInput): Promise<{ expense: Expense }> {
    const store = loadStore();
    const now = new Date().toISOString();
    const id = input.id || genId('exp');
    let receiptFileId = '';
    if (input.receiptImageBase64) {
      receiptFileId = genId('rcpt');
      store.receipts[receiptFileId] = {
        fileName: `${input.date}_${input.title}.jpg`,
        dataUrl: input.receiptImageBase64,
      };
    }

    const expense: Expense = {
      id,
      type: 'expense',
      date: input.date || getTodayISO(),
      title: input.title.trim(),
      category: input.category,
      currency: input.currency || 'TWD',
      originalAmount: input.originalAmount,
      exchangeRate: input.exchangeRate || 1,
      amountTWD: input.amountTWD,
      payer: input.payer,
      splitType: input.splitType,
      shareA: input.shareA,
      shareB: input.shareB,
      status: 'unsettled',
      settlementBatchId: '',
      note: input.note || '',
      receiptFileId,
      createdBy: store.activeUserSlot,
      createdAt: now,
      updatedAt: now,
    };

    store.expenses.push(expense);
    saveStore(store);
    return { expense };
  },

  async updateExpense(input: ExpenseDraftInput & { id: string }): Promise<{ expense: Expense }> {
    const store = loadStore();
    const idx = store.expenses.findIndex((e) => e.id === input.id);
    if (idx === -1) throw new Error('找不到該筆紀錄');
    const existing = store.expenses[idx];

    let receiptFileId = existing.receiptFileId;
    if (input.removeReceipt && receiptFileId) {
      delete store.receipts[receiptFileId];
      receiptFileId = '';
    }
    if (input.receiptImageBase64) {
      if (receiptFileId) delete store.receipts[receiptFileId];
      receiptFileId = genId('rcpt');
      store.receipts[receiptFileId] = {
        fileName: `${input.date}_${input.title}.jpg`,
        dataUrl: input.receiptImageBase64,
      };
    }

    const updated: Expense = {
      ...existing,
      date: input.date,
      title: input.title.trim(),
      category: input.category,
      currency: input.currency,
      originalAmount: input.originalAmount,
      exchangeRate: input.exchangeRate,
      amountTWD: input.amountTWD,
      payer: input.payer,
      splitType: input.splitType,
      shareA: input.shareA,
      shareB: input.shareB,
      note: input.note,
      receiptFileId,
      updatedAt: new Date().toISOString(),
    };

    store.expenses[idx] = updated;
    saveStore(store);
    return { expense: updated };
  },

  async deleteExpense(id: string): Promise<{ deletedId: string }> {
    const store = loadStore();
    const target = store.expenses.find((e) => e.id === id);
    if (target?.receiptFileId) {
      delete store.receipts[target.receiptFileId];
    }
    store.expenses = store.expenses.filter((e) => e.id !== id);
    saveStore(store);
    return { deletedId: id };
  },

  async settleUp(input: SettleUpInput): Promise<{ settlement: Expense; expenses: Expense[] }> {
    const store = loadStore();
    const now = new Date().toISOString();
    const settlementId = genId('stl');

    if (input.mode === 'full') {
      store.expenses = store.expenses.map((e) =>
        e.status === 'unsettled'
          ? { ...e, status: 'settled', settlementBatchId: settlementId, updatedAt: now }
          : e
      );
    }

    const settlement: Expense = {
      id: settlementId,
      type: 'settlement',
      date: input.date || getTodayISO(),
      title: input.title || (input.mode === 'full' ? '帳務結清歸零' : '部分還款'),
      category: 'settlement',
      currency: 'TWD',
      originalAmount: input.amountTWD,
      exchangeRate: 1,
      amountTWD: input.amountTWD,
      payer: input.payer,
      splitType: 'settlement',
      shareA: input.payer === 'A' ? input.amountTWD : 0,
      shareB: input.payer === 'B' ? input.amountTWD : 0,
      status: input.mode === 'full' ? 'settled' : 'unsettled',
      settlementBatchId: input.mode === 'full' ? settlementId : '',
      note: input.note || '',
      receiptFileId: '',
      createdBy: store.activeUserSlot,
      createdAt: now,
      updatedAt: now,
    };

    store.expenses.push(settlement);
    saveStore(store);
    return { settlement, expenses: store.expenses };
  },

  async deleteSettlement(id: string, restoreBatch: boolean): Promise<{ expenses: Expense[] }> {
    const store = loadStore();
    store.expenses = store.expenses.filter((e) => e.id !== id);
    if (restoreBatch) {
      const now = new Date().toISOString();
      store.expenses = store.expenses.map((e) =>
        e.settlementBatchId === id
          ? { ...e, status: 'unsettled', settlementBatchId: '', updatedAt: now }
          : e
      );
    }
    saveStore(store);
    return { expenses: store.expenses };
  },

  async saveTemplate(tpl: Omit<TemplateItem, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }): Promise<{
    templates: TemplateItem[];
  }> {
    const store = loadStore();
    const id = tpl.id || genId('tpl');
    const idx = store.templates.findIndex((t) => t.id === id);
    const nextItem: TemplateItem = {
      id,
      title: tpl.title.trim(),
      category: tpl.category,
      defaultAmount: tpl.defaultAmount,
      currency: tpl.currency || 'TWD',
      defaultPayer: tpl.defaultPayer,
      splitType: tpl.splitType,
      customShareA: tpl.customShareA,
      note: tpl.note || '',
      sortOrder: tpl.sortOrder ?? store.templates.length + 1,
    };
    if (idx === -1) store.templates.push(nextItem);
    else store.templates[idx] = nextItem;
    saveStore(store);
    return { templates: store.templates };
  },

  async deleteTemplate(id: string): Promise<{ templates: TemplateItem[] }> {
    const store = loadStore();
    store.templates = store.templates.filter((t) => t.id !== id);
    saveStore(store);
    return { templates: store.templates };
  },

  async saveCategory(cat: Omit<Category, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }): Promise<{
    categories: Category[];
  }> {
    const store = loadStore();
    const id = cat.id || genId('cat');
    const idx = store.categories.findIndex((c) => c.id === id);
    const nextCat: Category = {
      id,
      name: cat.name.trim(),
      icon: cat.icon || 'Tag',
      color: cat.color || '#64748b',
      sortOrder: cat.sortOrder ?? store.categories.length + 1,
    };
    if (idx === -1) store.categories.push(nextCat);
    else store.categories[idx] = nextCat;
    saveStore(store);
    return { categories: store.categories };
  },

  async deleteCategory(id: string): Promise<{ categories: Category[] }> {
    const store = loadStore();
    store.categories = store.categories.filter((c) => c.id !== id);
    saveStore(store);
    return { categories: store.categories };
  },

  async updateSettings(partial: Partial<AppSettings>): Promise<{ settings: AppSettings }> {
    const store = loadStore();
    store.settings = { ...store.settings, ...partial };
    saveStore(store);
    return { settings: store.settings };
  },

  async getReceiptImage(fileId: string): Promise<ReceiptImageData> {
    const store = loadStore();
    const found = store.receipts[fileId];
    if (!found) {
      throw new Error('找不到該收據圖片');
    }
    return {
      fileId,
      fileName: found.fileName,
      dataUrl: found.dataUrl,
      driveUrl: 'https://drive.google.com/',
    };
  },
};
