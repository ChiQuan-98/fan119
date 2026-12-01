import type { CurrencyCode, SplitType } from '../types';

export const CURRENCIES: { code: CurrencyCode; label: string; symbol: string; fallbackRate: number }[] = [
  { code: 'TWD', label: '新台幣 TWD', symbol: 'NT$', fallbackRate: 1 },
  { code: 'JPY', label: '日圓 JPY', symbol: '¥', fallbackRate: 0.21 },
  { code: 'USD', label: '美元 USD', symbol: 'US$', fallbackRate: 32.2 },
  { code: 'KRW', label: '韓元 KRW', symbol: '₩', fallbackRate: 0.023 },
  { code: 'EUR', label: '歐元 EUR', symbol: '€', fallbackRate: 34.5 },
  { code: 'HKD', label: '港幣 HKD', symbol: 'HK$', fallbackRate: 4.15 },
  { code: 'GBP', label: '英鎊 GBP', symbol: '£', fallbackRate: 41.0 },
  { code: 'THB', label: '泰銖 THB', symbol: '฿', fallbackRate: 0.94 },
];

export function getCurrencySymbol(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? `${code} `;
}

export function formatTWD(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasDecimal = Math.abs(safe - Math.round(safe)) > 0.01;
  return `$${safe.toLocaleString('zh-TW', {
    minimumFractionDigits: hasDecimal ? 1 : 0,
    maximumFractionDigits: 1,
  })}`;
}

export function formatOriginalCurrency(amount: number, currency: string): string {
  const sym = getCurrencySymbol(currency);
  return `${sym}${amount.toLocaleString('zh-TW', { maximumFractionDigits: 2 })}`;
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr;
  return `${dateStr.slice(5, 7)}/${dateStr.slice(8, 10)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentYearMonth(): string {
  return getTodayISO().slice(0, 7);
}

export function getSplitTypeLabel(splitType: SplitType): string {
  switch (splitType) {
    case 'equal':
      return '兩人平分';
    case 'full_for_other':
      return '全額代墊';
    case 'custom_amount':
      return '自訂金額';
    case 'custom_ratio':
      return '自訂比例';
    case 'settlement':
      return '結清還款';
    default:
      return '分攤';
  }
}
