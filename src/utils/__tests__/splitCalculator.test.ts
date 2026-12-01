import { describe, expect, it } from 'vitest';
import {
  buildMonthlyStats,
  calculateNetBalance,
  calculateSplitShares,
  convertToTWD,
} from '../splitCalculator';
import type { Category, Expense } from '../../types';

function makeExpense(overrides: Partial<Expense>): Expense {
  return {
    id: 'exp_1',
    type: 'expense',
    date: '2026-12-01',
    title: '測試消費',
    category: 'food',
    currency: 'TWD',
    originalAmount: 1000,
    exchangeRate: 1,
    amountTWD: 1000,
    payer: 'A',
    splitType: 'equal',
    shareA: 500,
    shareB: 500,
    status: 'unsettled',
    settlementBatchId: '',
    note: '',
    receiptFileId: '',
    createdBy: 'A',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('splitCalculator', () => {
  it('handles equal split accurately in both one_decimal and integer rounding modes', () => {
    const decimalShares = calculateSplitShares({
      amountTWD: 2801,
      payer: 'B',
      splitType: 'equal',
      roundingMode: 'one_decimal',
    });
    expect(decimalShares).toEqual({ shareA: 1400.5, shareB: 1400.5 });
    expect(decimalShares.shareA + decimalShares.shareB).toBe(2801);

    const integerShares = calculateSplitShares({
      amountTWD: 2801,
      payer: 'B',
      splitType: 'equal',
      roundingMode: 'integer',
    });
    expect(integerShares.shareA + integerShares.shareB).toBe(2801);
    expect(integerShares).toEqual({ shareA: 1401, shareB: 1400 });
  });

  it('handles full_for_other, custom_amount, and custom_ratio splits', () => {
    expect(
      calculateSplitShares({
        amountTWD: 600,
        payer: 'A',
        splitType: 'full_for_other',
      })
    ).toEqual({ shareA: 0, shareB: 600 });

    expect(
      calculateSplitShares({
        amountTWD: 600,
        payer: 'B',
        splitType: 'full_for_other',
      })
    ).toEqual({ shareA: 600, shareB: 0 });

    expect(
      calculateSplitShares({
        amountTWD: 1000,
        payer: 'A',
        splitType: 'custom_amount',
        customValueA: 350,
      })
    ).toEqual({ shareA: 350, shareB: 650 });

    expect(
      calculateSplitShares({
        amountTWD: 2520,
        payer: 'A',
        splitType: 'custom_ratio',
        customValueA: 40,
      })
    ).toEqual({ shareA: 1008, shareB: 1512 });
  });

  it('converts foreign currency to TWD properly', () => {
    expect(convertToTWD(12000, 0.21, 'one_decimal')).toBe(2520);
    expect(convertToTWD(100, 32.156, 'integer')).toBe(3216);
    expect(convertToTWD(0, 32.2, 'one_decimal')).toBe(0);
  });

  it('computes net balance across two-way expenses, partial settlements, and ignores settled items', () => {
    const expenses: Expense[] = [
      // B 付 2801 平分 => A 欠 B 1400.5
      makeExpense({
        id: '1',
        amountTWD: 2801,
        payer: 'B',
        shareA: 1400.5,
        shareB: 1400.5,
        status: 'unsettled',
      }),
      // A 付 1680 平分 => B 欠 A 840 => 淨值 A 欠 B 560.5
      makeExpense({
        id: '2',
        amountTWD: 1680,
        payer: 'A',
        shareA: 840,
        shareB: 840,
        status: 'unsettled',
      }),
      // A 付 2520 (40/60) => B 欠 A 1512 => 淨值 B 欠 A 951.5
      makeExpense({
        id: '3',
        amountTWD: 2520,
        payer: 'A',
        shareA: 1008,
        shareB: 1512,
        status: 'unsettled',
      }),
      // B 部分還款 451.5 => 淨值 B 欠 A 500
      makeExpense({
        id: '4',
        type: 'settlement',
        amountTWD: 451.5,
        payer: 'B',
        splitType: 'settlement',
        shareA: 0,
        shareB: 451.5,
        status: 'unsettled',
      }),
      // 已結清項目不應計入
      makeExpense({
        id: '5',
        amountTWD: 9999,
        payer: 'B',
        shareA: 4999.5,
        shareB: 4999.5,
        status: 'settled',
      }),
    ];

    const summary = calculateNetBalance(expenses, 'one_decimal');
    expect(summary.netBalance).toBe(500);
    expect(summary.debtor).toBe('B');
    expect(summary.creditor).toBe('A');
    expect(summary.amountOwed).toBe(500);
    expect(summary.unsettledCount).toBe(3);
    expect(summary.unsettledTotalSpend).toBe(7001);
  });

  it('builds monthly statistics excluding settlement transfers', () => {
    const categories: Category[] = [
      { id: 'food', name: '餐飲美食', icon: 'Utensils', color: '#f97316', sortOrder: 1 },
      { id: 'grocery', name: '採買日用', icon: 'ShoppingBag', color: '#10b981', sortOrder: 2 },
    ];
    const expenses: Expense[] = [
      makeExpense({ id: '1', date: '2026-12-01', category: 'food', amountTWD: 1000, payer: 'A', shareA: 500, shareB: 500 }),
      makeExpense({ id: '2', date: '2026-12-03', category: 'grocery', amountTWD: 2000, payer: 'B', shareA: 1000, shareB: 1000 }),
      makeExpense({
        id: '3',
        type: 'settlement',
        date: '2026-12-05',
        category: 'settlement',
        amountTWD: 500,
        payer: 'A',
        splitType: 'settlement',
        status: 'settled',
      }),
      makeExpense({ id: '4', date: '2026-11-15', category: 'food', amountTWD: 800, payer: 'A', shareA: 400, shareB: 400 }),
    ];

    const stats = buildMonthlyStats(expenses, categories, '2026-12');
    expect(stats.totalSpend).toBe(3000);
    expect(stats.expenseCount).toBe(2);
    expect(stats.paidByA).toBe(1000);
    expect(stats.paidByB).toBe(2000);
    expect(stats.byCategory[0].categoryId).toBe('grocery');
    expect(stats.byCategory[0].amount).toBe(2000);
    expect(stats.trend6Months).toHaveLength(6);
    expect(stats.trend6Months[4].total).toBe(800);
    expect(stats.trend6Months[5].total).toBe(3000);
  });
});
