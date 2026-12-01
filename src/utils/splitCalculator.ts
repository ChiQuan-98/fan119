import type {
  Category,
  CategoryStatItem,
  Expense,
  MonthlyStats,
  MonthlyTrendItem,
  NetBalanceSummary,
  RoundingMode,
  SplitType,
  UserSlot,
} from '../types';

export function roundAmount(value: number, mode: RoundingMode = 'one_decimal'): number {
  if (!Number.isFinite(value)) return 0;
  if (mode === 'integer') {
    return Math.round(value);
  }
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

export function convertToTWD(
  originalAmount: number,
  exchangeRate: number,
  mode: RoundingMode = 'one_decimal'
): number {
  if (!Number.isFinite(originalAmount) || !Number.isFinite(exchangeRate)) return 0;
  if (originalAmount <= 0 || exchangeRate <= 0) return 0;
  return roundAmount(originalAmount * exchangeRate, mode);
}

/**
 * 計算單筆消費中 A 與 B 各自應負擔的台幣金額
 * 保證 shareA + shareB 嚴格等於 amountTWD（無浮點數尾差）
 */
export function calculateSplitShares(params: {
  amountTWD: number;
  payer: UserSlot;
  splitType: Exclude<SplitType, 'settlement'>;
  /** custom_amount 時代表 A 應負擔金額；custom_ratio 時代表 A 的百分比 (0~100) */
  customValueA?: number;
  roundingMode?: RoundingMode;
}): { shareA: number; shareB: number } {
  const mode = params.roundingMode ?? 'one_decimal';
  const total = roundAmount(Math.max(0, params.amountTWD), mode);

  if (total === 0) {
    return { shareA: 0, shareB: 0 };
  }

  let rawShareA = 0;

  switch (params.splitType) {
    case 'equal': {
      rawShareA = roundAmount(total / 2, mode);
      break;
    }
    case 'full_for_other': {
      // 付款人全額幫另一人代墊
      rawShareA = params.payer === 'A' ? 0 : total;
      break;
    }
    case 'custom_amount': {
      const clamped = Math.min(total, Math.max(0, Number(params.customValueA ?? 0)));
      rawShareA = roundAmount(clamped, mode);
      break;
    }
    case 'custom_ratio': {
      const ratio = Math.min(100, Math.max(0, Number(params.customValueA ?? 50)));
      rawShareA = roundAmount((total * ratio) / 100, mode);
      break;
    }
    default: {
      rawShareA = roundAmount(total / 2, mode);
    }
  }

  const shareA = Math.min(total, Math.max(0, rawShareA));
  const shareB = roundAmount(total - shareA, mode);

  return { shareA, shareB };
}

/**
 * 計算目前所有未結帳務的淨結餘
 * netBalance > 0 => B 欠 A
 * netBalance < 0 => A 欠 B
 */
export function calculateNetBalance(
  expenses: Expense[],
  roundingMode: RoundingMode = 'one_decimal'
): NetBalanceSummary {
  let rawNet = 0;
  let unsettledCount = 0;
  let unsettledTotalSpend = 0;

  for (const item of expenses) {
    if (item.status !== 'unsettled') continue;

    if (item.type === 'expense') {
      unsettledCount += 1;
      unsettledTotalSpend += item.amountTWD;
      if (item.payer === 'A') {
        // A 先代墊，B 應負擔 shareB => B 欠 A 增加 shareB
        rawNet += item.shareB;
      } else {
        // B 先代墊，A 應負擔 shareA => A 欠 B 增加 shareA
        rawNet -= item.shareA;
      }
    } else if (item.type === 'settlement') {
      // 未結狀態的「部分還款」
      if (item.payer === 'B') {
        // B 還款給 A => B 欠 A 減少
        rawNet -= item.amountTWD;
      } else {
        // A 還款給 B => A 欠 B 減少（net 往正數方向移動）
        rawNet += item.amountTWD;
      }
    }
  }

  const netBalance = roundAmount(rawNet, roundingMode);
  const absAmount = Math.abs(netBalance);

  if (absAmount < 0.05) {
    return {
      netBalance: 0,
      debtor: null,
      creditor: null,
      amountOwed: 0,
      unsettledCount,
      unsettledTotalSpend: roundAmount(unsettledTotalSpend, roundingMode),
    };
  }

  return {
    netBalance,
    debtor: netBalance > 0 ? 'B' : 'A',
    creditor: netBalance > 0 ? 'A' : 'B',
    amountOwed: absAmount,
    unsettledCount,
    unsettledTotalSpend: roundAmount(unsettledTotalSpend, roundingMode),
  };
}

/**
 * 計算單筆消費在清單上顯示的「誰欠誰多少」文字資訊
 */
export function getExpenseDebtEffect(expense: Expense): {
  debtor: UserSlot | null;
  creditor: UserSlot | null;
  amount: number;
} {
  if (expense.type === 'settlement') {
    return {
      debtor: expense.payer,
      creditor: expense.payer === 'A' ? 'B' : 'A',
      amount: expense.amountTWD,
    };
  }

  if (expense.payer === 'A') {
    if (expense.shareB <= 0) return { debtor: null, creditor: null, amount: 0 };
    return { debtor: 'B', creditor: 'A', amount: expense.shareB };
  }

  if (expense.shareA <= 0) return { debtor: null, creditor: null, amount: 0 };
  return { debtor: 'A', creditor: 'B', amount: expense.shareA };
}

/**
 * 產生指定月份的統計資料與近 6 個月趨勢（自動排除結清轉帳，只統計真實消費）
 */
export function buildMonthlyStats(
  expenses: Expense[],
  categories: Category[],
  yearMonth: string,
  roundingMode: RoundingMode = 'one_decimal'
): MonthlyStats {
  const realExpenses = expenses.filter((e) => e.type === 'expense');
  const monthExpenses = realExpenses.filter((e) => e.date.startsWith(yearMonth));

  let totalSpend = 0;
  let paidByA = 0;
  let paidByB = 0;
  let shareOfA = 0;
  let shareOfB = 0;

  const categoryMap = new Map<string, { amount: number; count: number }>();

  for (const e of monthExpenses) {
    totalSpend += e.amountTWD;
    if (e.payer === 'A') {
      paidByA += e.amountTWD;
    } else {
      paidByB += e.amountTWD;
    }
    shareOfA += e.shareA;
    shareOfB += e.shareB;

    const prev = categoryMap.get(e.category) ?? { amount: 0, count: 0 };
    categoryMap.set(e.category, {
      amount: prev.amount + e.amountTWD,
      count: prev.count + 1,
    });
  }

  const catLookup = new Map(categories.map((c) => [c.id, c]));
  const byCategory: CategoryStatItem[] = Array.from(categoryMap.entries())
    .map(([categoryId, data]) => {
      const cat = catLookup.get(categoryId);
      const amount = roundAmount(data.amount, roundingMode);
      return {
        categoryId,
        name: cat?.name ?? '其他雜支',
        color: cat?.color ?? '#64748b',
        icon: cat?.icon ?? 'Tag',
        amount,
        count: data.count,
        percentage: totalSpend > 0 ? Math.round((data.amount / totalSpend) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const trendMonths = getLastNYearMonths(yearMonth, 6);
  const trend6Months: MonthlyTrendItem[] = trendMonths.map((ym) => {
    let total = 0;
    let pA = 0;
    let pB = 0;
    for (const e of realExpenses) {
      if (!e.date.startsWith(ym)) continue;
      total += e.amountTWD;
      if (e.payer === 'A') pA += e.amountTWD;
      else pB += e.amountTWD;
    }
    const monthNum = Number(ym.slice(5, 7));
    return {
      month: ym,
      label: `${monthNum}月`,
      total: roundAmount(total, roundingMode),
      paidByA: roundAmount(pA, roundingMode),
      paidByB: roundAmount(pB, roundingMode),
    };
  });

  return {
    yearMonth,
    totalSpend: roundAmount(totalSpend, roundingMode),
    expenseCount: monthExpenses.length,
    paidByA: roundAmount(paidByA, roundingMode),
    paidByB: roundAmount(paidByB, roundingMode),
    shareOfA: roundAmount(shareOfA, roundingMode),
    shareOfB: roundAmount(shareOfB, roundingMode),
    byCategory,
    trend6Months,
  };
}

export function getLastNYearMonths(baseYearMonth: string, count: number): string[] {
  const [yStr, mStr] = baseYearMonth.split('-');
  const baseYear = Number(yStr) || new Date().getFullYear();
  const baseMonth = Number(mStr) || new Date().getMonth() + 1;

  const list: string[] = [];
  for (let offset = count - 1; offset >= 0; offset--) {
    const d = new Date(baseYear, baseMonth - 1 - offset, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    list.push(`${y}-${m}`);
  }
  return list;
}
