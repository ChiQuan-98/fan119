import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Globe2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  AppSettings,
  Category,
  Expense,
  ExpenseDraftInput,
  SplitType,
  TemplateItem,
  UserSlot,
} from '../types';
import { calculateSplitShares, convertToTWD } from '../utils/splitCalculator';
import { CURRENCIES, formatTWD, getCurrencySymbol, getTodayISO } from '../utils/format';
import { fetchExchangeRateToTWD } from '../services/exchangeRate';
import { compressReceiptImage } from '../utils/imageCompress';
import { CategoryIcon } from './CategoryIcon';

interface ExpenseFormCardProps {
  settings: AppSettings;
  categories: Category[];
  currentUserSlot: UserSlot;
  initialExpense?: Expense | null;
  appliedTemplate?: TemplateItem | null;
  onClearAppliedTemplate?: () => void;
  onSubmit: (draft: ExpenseDraftInput) => Promise<void>;
  onCancel?: () => void;
  submitting?: boolean;
}

export function ExpenseFormCard({
  settings,
  categories,
  currentUserSlot,
  initialExpense,
  appliedTemplate,
  onClearAppliedTemplate,
  onSubmit,
  onCancel,
  submitting = false,
}: ExpenseFormCardProps) {
  const isEditing = Boolean(initialExpense);

  const [title, setTitle] = useState(initialExpense?.title ?? '');
  const [currency, setCurrency] = useState(initialExpense?.currency ?? 'TWD');
  const [originalAmountStr, setOriginalAmountStr] = useState(
    initialExpense ? String(initialExpense.originalAmount) : ''
  );
  const [exchangeRateStr, setExchangeRateStr] = useState(
    initialExpense ? String(initialExpense.exchangeRate) : '1'
  );
  const [category, setCategory] = useState(
    initialExpense?.category ?? categories[0]?.id ?? 'food'
  );
  const [payer, setPayer] = useState<UserSlot>(initialExpense?.payer ?? currentUserSlot);
  const [splitType, setSplitType] = useState<Exclude<SplitType, 'settlement'>>(
    initialExpense && initialExpense.splitType !== 'settlement'
      ? initialExpense.splitType
      : 'equal'
  );
  const [customValueAStr, setCustomValueAStr] = useState(() => {
    if (!initialExpense) return '50';
    if (initialExpense.splitType === 'custom_amount') return String(initialExpense.shareA);
    if (initialExpense.splitType === 'custom_ratio' && initialExpense.amountTWD > 0) {
      return String(Math.round((initialExpense.shareA / initialExpense.amountTWD) * 100));
    }
    return '50';
  });
  const [date, setDate] = useState(initialExpense?.date ?? getTodayISO());
  const [note, setNote] = useState(initialExpense?.note ?? '');
  const [showMore, setShowMore] = useState(
    Boolean(initialExpense && (initialExpense.note || initialExpense.receiptFileId))
  );
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);
  const [loadingRate, setLoadingRate] = useState(false);
  const [rateHint, setRateHint] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 套用常用項目範本
  useEffect(() => {
    if (!appliedTemplate || isEditing) return;
    setTitle(appliedTemplate.title);
    setCategory(appliedTemplate.category || categories[0]?.id || 'other');
    setCurrency(appliedTemplate.currency || 'TWD');
    setOriginalAmountStr(appliedTemplate.defaultAmount > 0 ? String(appliedTemplate.defaultAmount) : '');
    setExchangeRateStr('1');
    setPayer(
      appliedTemplate.defaultPayer === 'self' ? currentUserSlot : appliedTemplate.defaultPayer
    );
    setSplitType(appliedTemplate.splitType || 'equal');
    if (appliedTemplate.customShareA !== undefined) {
      setCustomValueAStr(String(appliedTemplate.customShareA));
    }
    setNote(appliedTemplate.note || '');
    if (appliedTemplate.note) setShowMore(true);
    setFormError(null);
    onClearAppliedTemplate?.();
  }, [appliedTemplate, isEditing, categories, currentUserSlot, onClearAppliedTemplate]);

  const numericOriginal = Number(originalAmountStr) || 0;
  const numericRate = currency === 'TWD' ? 1 : Number(exchangeRateStr) || 0;

  const amountTWD = useMemo(() => {
    if (currency === 'TWD') {
      return convertToTWD(numericOriginal, 1, settings.roundingMode);
    }
    return convertToTWD(numericOriginal, numericRate, settings.roundingMode);
  }, [currency, numericOriginal, numericRate, settings.roundingMode]);

  const shares = useMemo(() => {
    return calculateSplitShares({
      amountTWD,
      payer,
      splitType,
      customValueA: Number(customValueAStr) || 0,
      roundingMode: settings.roundingMode,
    });
  }, [amountTWD, payer, splitType, customValueAStr, settings.roundingMode]);

  const handleCurrencyChange = async (nextCurrency: string) => {
    setCurrency(nextCurrency);
    setRateHint(null);
    if (nextCurrency === 'TWD') {
      setExchangeRateStr('1');
      return;
    }
    setLoadingRate(true);
    const result = await fetchExchangeRateToTWD(nextCurrency);
    setExchangeRateStr(String(result.rate));
    setRateHint(result.source === 'live' ? '已自動帶入參考匯率（可手動修改）' : '已帶入預設參考匯率');
    setLoadingRate(false);
  };

  const handleRefreshRate = async () => {
    if (currency === 'TWD') return;
    setLoadingRate(true);
    const result = await fetchExchangeRateToTWD(currency);
    setExchangeRateStr(String(result.rate));
    setRateHint(result.source === 'live' ? '已更新即時參考匯率' : '目前使用預設參考匯率');
    setLoadingRate(false);
  };

  const handleReceiptSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    setFormError(null);
    try {
      const compressed = await compressReceiptImage(file);
      setReceiptPreview(compressed);
      setRemoveExistingReceipt(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '處理圖片失敗');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('請輸入品項用途');
      return;
    }
    if (numericOriginal <= 0) {
      setFormError('請輸入大於 0 的金額');
      return;
    }
    if (currency !== 'TWD' && numericRate <= 0) {
      setFormError('請輸入正確的匯率');
      return;
    }
    if (splitType === 'custom_amount' && Number(customValueAStr) > amountTWD) {
      setFormError(`${settings.userAName} 的自訂金額不可超過總金額`);
      return;
    }

    await onSubmit({
      id: initialExpense?.id,
      date,
      title: title.trim(),
      category,
      currency,
      originalAmount: numericOriginal,
      exchangeRate: numericRate,
      amountTWD,
      payer,
      splitType,
      shareA: shares.shareA,
      shareB: shares.shareB,
      note: note.trim(),
      receiptImageBase64: receiptPreview ?? undefined,
      removeReceipt: removeExistingReceipt,
    });

    if (!isEditing) {
      setTitle('');
      setOriginalAmountStr('');
      setCurrency('TWD');
      setExchangeRateStr('1');
      setSplitType('equal');
      setCustomValueAStr('50');
      setNote('');
      setDate(getTodayISO());
      setReceiptPreview(null);
      setRateHint(null);
    }
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-4"
    >
      {/* 第一列：品項與金額 */}
      <div className="grid grid-cols-12 gap-3">
        <div className="col-span-7">
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            品項用途
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：晚餐、好市多"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 px-3 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition"
          />
        </div>
        <div className="col-span-5">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">金額</label>
            <select
              aria-label="幣別"
              value={currency}
              onChange={(e) => handleCurrencyChange(e.target.value)}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 bg-transparent focus:outline-none cursor-pointer"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code} className="dark:bg-slate-900">
                  {c.code}
                </option>
              ))}
            </select>
          </div>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
              {getCurrencySymbol(currency)}
            </span>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={originalAmountStr}
              onChange={(e) => setOriginalAmountStr(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 pl-10 pr-3 py-2.5 text-right font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition"
            />
          </div>
        </div>
      </div>

      {/* 外幣匯率展開區塊 */}
      {currency !== 'TWD' && (
        <div className="rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-900/60 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <Globe2 className="w-3.5 h-3.5" />
              <span>外幣匯率換算 (1 {currency} → TWD)</span>
            </div>
            <button
              type="button"
              onClick={handleRefreshRate}
              disabled={loadingRate}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${loadingRate ? 'animate-spin' : ''}`} />
              抓參考匯率
            </button>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={exchangeRateStr}
              onChange={(e) => setExchangeRateStr(e.target.value)}
              aria-label="匯率"
              className="w-28 rounded-xl border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
            <div className="flex-1 text-right">
              <span className="text-xs text-slate-500 dark:text-slate-400 mr-1.5">折合台幣</span>
              <span className="text-base font-bold text-sky-700 dark:text-sky-300">
                {formatTWD(amountTWD)}
              </span>
            </div>
          </div>
          {rateHint && <p className="text-[11px] text-sky-600/80 dark:text-sky-400/80">{rateHint}</p>}
        </div>
      )}

      {/* 分類快選列 */}
      <div>
        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
          消費分類
        </label>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  active
                    ? 'text-white border-transparent shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                style={active ? { backgroundColor: cat.color } : undefined}
              >
                <CategoryIcon icon={cat.icon} className="w-3.5 h-3.5" />
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 誰先付 & 怎麼分攤 */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            誰先付款？
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(['A', 'B'] as UserSlot[]).map((slot) => {
              const label = slot === 'A' ? settings.userAName : settings.userBName;
              const active = payer === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setPayer(slot)}
                  className={`py-2 rounded-lg text-xs font-semibold transition ${
                    active
                      ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  {label} 付的
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            分攤方式
          </label>
          <select
            value={splitType}
            onChange={(e) => {
              const next = e.target.value as Exclude<SplitType, 'settlement'>;
              setSplitType(next);
              if (next === 'custom_ratio') setCustomValueAStr('50');
              if (next === 'custom_amount') setCustomValueAStr(String(Math.round(amountTWD / 2)));
            }}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <option value="equal">兩人平分 (50/50)</option>
            <option value="full_for_other">
              幫{payer === 'A' ? settings.userBName : settings.userAName}全額代墊
            </option>
            <option value="custom_amount">自訂金額</option>
            <option value="custom_ratio">自訂比例 (%)</option>
          </select>
        </div>
      </div>

      {/* 自訂金額 / 自訂比例控制項 */}
      {(splitType === 'custom_amount' || splitType === 'custom_ratio') && (
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {splitType === 'custom_ratio'
                ? `${settings.userAName} 負擔比例 (%)`
                : `${settings.userAName} 應負擔金額 (TWD)`}
            </span>
            <span className="text-slate-400">
              {splitType === 'custom_ratio'
                ? `${settings.userBName}：${Math.max(0, 100 - (Number(customValueAStr) || 0))}%`
                : `${settings.userBName}：${formatTWD(shares.shareB)}`}
            </span>
          </div>
          {splitType === 'custom_ratio' ? (
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Number(customValueAStr) || 0}
                onChange={(e) => setCustomValueAStr(e.target.value)}
                className="flex-1 accent-blue-600"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={customValueAStr}
                onChange={(e) => setCustomValueAStr(e.target.value)}
                className="w-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-center text-sm font-semibold"
              />
            </div>
          ) : (
            <input
              type="number"
              inputMode="decimal"
              min={0}
              max={amountTWD}
              step="any"
              value={customValueAStr}
              onChange={(e) => setCustomValueAStr(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold"
            />
          )}
        </div>
      )}

      {/* 即時分攤預覽列 */}
      {amountTWD > 0 && (
        <div className="flex items-center justify-between rounded-xl bg-blue-50/70 dark:bg-blue-950/30 px-3 py-2 text-xs text-blue-800 dark:text-blue-200">
          <span>
            {settings.userAName} 負擔 <strong>{formatTWD(shares.shareA)}</strong> ·{' '}
            {settings.userBName} 負擔 <strong>{formatTWD(shares.shareB)}</strong>
          </span>
          <span className="font-semibold">
            {payer === 'A'
              ? shares.shareB > 0
                ? `${settings.userBName}欠${settings.userAName} ${formatTWD(shares.shareB)}`
                : '無欠款'
              : shares.shareA > 0
                ? `${settings.userAName}欠${settings.userBName} ${formatTWD(shares.shareA)}`
                : '無欠款'}
          </span>
        </div>
      )}

      {/* 選填：日期、備註、收據拍照 */}
      <div>
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition"
        >
          {showMore ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>日期 / 備註 / 上傳收據照片</span>
          {(receiptPreview || (initialExpense?.receiptFileId && !removeExistingReceipt)) && (
            <span className="ml-1 inline-flex items-center rounded-full bg-emerald-100 dark:bg-emerald-900/50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              已附收據
            </span>
          )}
        </button>

        {showMore && (
          <div className="mt-3 space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  消費日期
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  收據照片（存至 Quan&Fang）
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleReceiptSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={compressing}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 transition"
                >
                  {compressing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                  <span>{receiptPreview ? '更換照片' : '拍照 / 選擇收據'}</span>
                </button>
              </div>
            </div>

            {receiptPreview && (
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 flex items-center gap-3">
                <img
                  src={receiptPreview}
                  alt="收據預覽"
                  className="w-14 h-14 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    已準備上傳新收據照片
                  </p>
                  <p className="text-[11px] text-slate-400">
                    已自動壓縮，送出後存入 Google Drive「Quan&Fang」資料夾
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptPreview(null)}
                  className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl"
                  title="移除照片"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}

            {!receiptPreview && initialExpense?.receiptFileId && !removeExistingReceipt && (
              <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs">
                <span className="text-slate-600 dark:text-slate-300">目前此筆帳目已附加雲端收據</span>
                <button
                  type="button"
                  onClick={() => setRemoveExistingReceipt(true)}
                  className="text-red-500 font-medium hover:underline"
                >
                  移除原有收據
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                備註（選填）
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="補充明細、地點或分攤說明…"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
              />
            </div>
          </div>
        )}
      </div>

      {formError && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-3 py-2 rounded-xl">
          {formError}
        </p>
      )}

      <div className="flex gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-2xl border border-slate-200 dark:border-slate-700 py-3 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            取消
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || compressing}
          className="flex-[2] inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] text-white py-3 text-sm font-bold shadow-md shadow-emerald-500/20 transition disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : isEditing ? (
            <Save className="w-4 h-4" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          <span>{submitting ? '同步試算表中…' : isEditing ? '儲存修改' : '新增這筆紀錄'}</span>
        </button>
      </div>
    </form>
  );
}
