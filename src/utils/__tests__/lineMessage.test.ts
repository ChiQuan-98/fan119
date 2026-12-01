import { describe, expect, it } from 'vitest';
import {
  formatReminderMessage,
  formatSettlementMessage,
  getDesktopLineShareUrl,
  getLineShareUrl,
} from '../lineMessage';
import type { AppSettings, Expense, NetBalanceSummary } from '../../types';

const settings: AppSettings = {
  appTitle: '銓 & 芳 雲端分帳',
  userAName: '銓',
  userBName: '芳',
  userAPaymentInfo: '台新 (812) 12345678',
  userBPaymentInfo: '國泰 (013) 87654321',
  roundingMode: 'one_decimal',
};

describe('lineMessage', () => {
  it('formats payment reminder with items and creditor payment info', () => {
    const balance: NetBalanceSummary = {
      netBalance: 951.5,
      debtor: 'B',
      creditor: 'A',
      amountOwed: 951.5,
      unsettledCount: 1,
      unsettledTotalSpend: 2520,
    };
    const items: Expense[] = [
      {
        id: '1',
        type: 'expense',
        date: '2026-12-01',
        title: '日本藥妝',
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
        note: '',
        receiptFileId: '',
        createdBy: 'A',
        createdAt: '',
        updatedAt: '',
      },
    ];

    const msg = formatReminderMessage({
      settings,
      balance,
      unsettledExpenses: items,
      includeItems: true,
      includePaymentInfo: true,
    });

    expect(msg).toContain('芳 應給 銓：$951.5');
    expect(msg).toContain('日本藥妝 [JPY 12,000]');
    expect(msg).toContain('台新 (812) 12345678');

    const msgNoPay = formatReminderMessage({
      settings,
      balance,
      unsettledExpenses: items,
      includeItems: false,
      includePaymentInfo: false,
    });
    expect(msgNoPay).not.toContain('台新 (812)');
    expect(msgNoPay).not.toContain('未結明細');
  });

  it('formats settlement message and encodes LINE share URL', () => {
    const msg = formatSettlementMessage({
      settings,
      payer: 'B',
      amountTWD: 1451,
      mode: 'full',
      date: '2026-12-01',
      itemCount: 3,
    });
    expect(msg).toContain('芳 已付給 銓 $1,451');
    expect(msg).toContain('已歸檔 3 筆未結明細');

    const url = getLineShareUrl(msg);
    expect(url.startsWith('https://line.me/R/share?text=')).toBe(true);
    expect(decodeURIComponent(url.replace('https://line.me/R/share?text=', ''))).toBe(msg);

    const desktopUrl = getDesktopLineShareUrl(msg);
    expect(desktopUrl.startsWith('https://social-plugins.line.me/lineit/share?text=')).toBe(true);
    expect(
      decodeURIComponent(desktopUrl.replace('https://social-plugins.line.me/lineit/share?text=', ''))
    ).toBe(msg);
  });
});
