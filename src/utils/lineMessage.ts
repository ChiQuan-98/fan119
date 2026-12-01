import type { AppSettings, Expense, MonthlyStats, NetBalanceSummary } from '../types';
import { formatTWD } from './format';

export function formatReminderMessage(params: {
  settings: AppSettings;
  balance: NetBalanceSummary;
  unsettledExpenses: Expense[];
  includeItems: boolean;
  includePaymentInfo: boolean;
  customGreeting?: string;
}): string {
  const { settings, balance, unsettledExpenses, includeItems, includePaymentInfo, customGreeting } = params;

  if (!balance.debtor || !balance.creditor || balance.amountOwed <= 0) {
    return `【${settings.appTitle}】\n目前雙方帳務已兩清，沒有待付款項目！🎉`;
  }

  const debtorName = balance.debtor === 'A' ? settings.userAName : settings.userBName;
  const creditorName = balance.creditor === 'A' ? settings.userAName : settings.userBName;
  const paymentInfo =
    balance.creditor === 'A' ? settings.userAPaymentInfo.trim() : settings.userBPaymentInfo.trim();

  const lines: string[] = [];
  lines.push(`【${settings.appTitle}｜付款提醒】`);
  if (customGreeting && customGreeting.trim()) {
    lines.push(customGreeting.trim());
  } else {
    lines.push(`哈囉 ${debtorName}～提醒一下目前累積分帳結餘：`);
  }
  lines.push(`💰 ${debtorName} 應給 ${creditorName}：${formatTWD(balance.amountOwed)}`);
  lines.push(`（共 ${balance.unsettledCount} 筆未結消費，合計 ${formatTWD(balance.unsettledTotalSpend)}）`);

  if (includeItems && unsettledExpenses.length > 0) {
    lines.push('');
    lines.push('📋 未結明細：');
    const sorted = [...unsettledExpenses]
      .filter((e) => e.status === 'unsettled')
      .sort((a, b) => (a.date < b.date ? 1 : -1));
    const displayList = sorted.slice(0, 10);
    for (const item of displayList) {
      const payerName = item.payer === 'A' ? settings.userAName : settings.userBName;
      const dateShort = item.date.slice(5).replace('-', '/');
      if (item.type === 'settlement') {
        lines.push(`• ${dateShort} ${item.title}（${payerName}已還 ${formatTWD(item.amountTWD)}）`);
      } else {
        const fxTag =
          item.currency !== 'TWD' ? ` [${item.currency} ${item.originalAmount.toLocaleString()}]` : '';
        lines.push(`• ${dateShort} ${item.title}${fxTag}：${payerName}付 ${formatTWD(item.amountTWD)}`);
      }
    }
    if (sorted.length > displayList.length) {
      lines.push(`…另有 ${sorted.length - displayList.length} 筆明細`);
    }
  }

  if (includePaymentInfo && paymentInfo) {
    lines.push('');
    lines.push(`🏦 ${creditorName} 收款資訊：`);
    lines.push(paymentInfo);
  }

  return lines.join('\n');
}

export function formatSettlementMessage(params: {
  settings: AppSettings;
  payer: 'A' | 'B';
  amountTWD: number;
  mode: 'full' | 'partial';
  date: string;
  itemCount?: number;
}): string {
  const { settings, payer, amountTWD, mode, date, itemCount } = params;
  const payerName = payer === 'A' ? settings.userAName : settings.userBName;
  const receiverName = payer === 'A' ? settings.userBName : settings.userAName;

  if (mode === 'full') {
    return [
      `【${settings.appTitle}｜帳務已結清】`,
      `🤝 ${payerName} 已付給 ${receiverName} ${formatTWD(amountTWD)}`,
      `📅 結清日期：${date}`,
      itemCount ? `✅ 已歸檔 ${itemCount} 筆未結明細，目前雙方兩清！` : '✅ 目前雙方帳務已兩清！',
    ].join('\n');
  }

  return [
    `【${settings.appTitle}｜部分還款紀錄】`,
    `💸 ${payerName} 已先還給 ${receiverName} ${formatTWD(amountTWD)}`,
    `📅 日期：${date}`,
  ].join('\n');
}

export function formatMonthlySummaryMessage(settings: AppSettings, stats: MonthlyStats): string {
  const lines: string[] = [
    `【${settings.appTitle}｜${stats.yearMonth} 月度帳單摘要】`,
    `💳 本月共同消費：${formatTWD(stats.totalSpend)}（共 ${stats.expenseCount} 筆）`,
    `• ${settings.userAName} 實付：${formatTWD(stats.paidByA)}（應負擔 ${formatTWD(stats.shareOfA)}）`,
    `• ${settings.userBName} 實付：${formatTWD(stats.paidByB)}（應負擔 ${formatTWD(stats.shareOfB)}）`,
  ];

  if (stats.byCategory.length > 0) {
    lines.push('');
    lines.push('📊 支出前三分類：');
    for (const cat of stats.byCategory.slice(0, 3)) {
      lines.push(`• ${cat.name}：${formatTWD(cat.amount)}（${cat.percentage}%）`);
    }
  }

  return lines.join('\n');
}

export function getLineShareUrl(message: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(message)}`;
}

/**
 * 電腦版瀏覽器專用的 LINE 官方網頁分享連結
 */
export function getDesktopLineShareUrl(message: string): string {
  return `https://social-plugins.line.me/lineit/share?text=${encodeURIComponent(message)}`;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

