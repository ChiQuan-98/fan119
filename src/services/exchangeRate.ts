import { CURRENCIES } from '../utils/format';

const RATE_CACHE = new Map<string, { rate: number; fetchedAt: number }>();
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 分鐘快取

export async function fetchExchangeRateToTWD(currency: string): Promise<{
  rate: number;
  source: 'live' | 'fallback';
}> {
  if (currency === 'TWD') {
    return { rate: 1, source: 'live' };
  }

  const cached = RATE_CACHE.get(currency);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return { rate: cached.rate, source: 'live' };
  }

  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(currency)}`);
    if (!res.ok) throw new Error('HTTP error');
    const json = await res.json();
    const twdRate = Number(json?.rates?.TWD);
    if (Number.isFinite(twdRate) && twdRate > 0) {
      const rounded = Math.round(twdRate * 10000) / 10000;
      RATE_CACHE.set(currency, { rate: rounded, fetchedAt: Date.now() });
      return { rate: rounded, source: 'live' };
    }
  } catch {
    // 失敗時退回參考匯率
  }

  const fallback = CURRENCIES.find((c) => c.code === currency)?.fallbackRate ?? 1;
  return { rate: fallback, source: 'fallback' };
}
