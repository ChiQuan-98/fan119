import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Handshake,
  Loader2,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  Category,
  Expense,
  ExpenseDraftInput,
  NetBalanceSummary,
  ReceiptImageData,
  SettleUpInput,
  UserSlot,
} from '../types';
import { formatTWD, getTodayISO } from '../utils/format';
import {
  formatReminderMessage,
  formatSettlementMessage,
  getDesktopLineShareUrl,
  getLineShareUrl,
  isMobileDevice,
} from '../utils/lineMessage';
import { ExpenseFormCard } from './ExpenseFormCard';

async function copyTextSafely(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    document.body.removeChild(area);
  }
}

function openLineShare(text: string): void {
  // 背景先備份一份到剪貼簿，不阻塞同步點擊手勢以免瀏覽器攔截開啟視窗
  void copyTextSafely(text);
  if (isMobileDevice()) {
    // 手機上使用同頁跳轉直接觸發 iOS Universal Links / Android App Links 喚醒 LINE App
    window.location.href = getLineShareUrl(text);
  } else {
    // 電腦版使用 LINE 官方網頁分享視窗
    window.open(getDesktopLineShareUrl(text), '_blank', 'noopener,noreferrer');
  }
}

function ModalBackdrop({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200/80 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600"
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * 結清歸零 / 部分還款彈窗
 */
export function SettleUpModal({
  settings,
  balance,
  onConfirm,
  onClose,
}: {
  settings: AppSettings;
  balance: NetBalanceSummary;
  onConfirm: (input: SettleUpInput) => Promise<void>;
  onClose: () => void;
}) {
  const defaultPayer: UserSlot = balance.debtor ?? 'B';
  const [mode, setMode] = useState<'full' | 'partial'>('full');
  const [payer, setPayer] = useState<UserSlot>(defaultPayer);
  const [amountStr, setAmountStr] = useState(String(balance.amountOwed || 0));
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completedMessage, setCompletedMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const payerName = payer === 'A' ? settings.userAName : settings.userBName;
  const receiverName = payer === 'A' ? settings.userBName : settings.userAName;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = mode === 'full' ? balance.amountOwed : Number(amountStr) || 0;
    if (amount <= 0) return;

    setSubmitting(true);
    try {
      await onConfirm({
        mode,
        payer,
        amountTWD: amount,
        date,
        title: mode === 'full' ? '帳務結清歸零' : '部分還款',
        note: note.trim(),
      });
      setCompletedMessage(
        formatSettlementMessage({
          settings,
          payer,
          amountTWD: amount,
          mode,
          date,
          itemCount: mode === 'full' ? balance.unsettledCount : undefined,
        })
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!completedMessage) return;
    await copyTextSafely(completedMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!completedMessage || !canNativeShare) return;
    try {
      await navigator.share({ title: settings.appTitle, text: completedMessage });
    } catch {
      // 使用者取消分享
    }
  };

  return (
    <ModalBackdrop title="帳務結清與還款" onClose={onClose}>
      {completedMessage ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 p-4 text-center">
            <Handshake className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
            <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
              已記錄並同步至 Google 試算表！
            </p>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-xs rounded-2xl bg-slate-50 dark:bg-slate-800 p-3.5 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
            {completedMessage}
          </pre>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              {copied ? '已複製' : '複製文字'}
            </button>
            <button
              type="button"
              onClick={() => openLineShare(completedMessage)}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#06C755] hover:bg-[#05b34c] py-2.5 text-xs font-bold text-white"
            >
              <MessageCircle className="w-4 h-4" />
              傳送到 LINE
            </button>
          </div>
          {canNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 py-2.5 text-xs font-bold"
            >
              <Share2 className="w-4 h-4" />
              使用手機系統分享（選 LINE 聯絡人）
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl bg-slate-900 dark:bg-slate-700 text-white py-2.5 text-sm font-semibold"
          >
            完成
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('full');
                setPayer(defaultPayer);
                setAmountStr(String(balance.amountOwed || 0));
              }}
              className={`py-2 rounded-xl text-xs font-bold transition ${
                mode === 'full'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              全額結清歸零
            </button>
            <button
              type="button"
              onClick={() => setMode('partial')}
              className={`py-2 rounded-xl text-xs font-bold transition ${
                mode === 'partial'
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              部分還款
            </button>
          </div>

          {mode === 'full' ? (
            <div className="rounded-2xl bg-blue-50 dark:bg-blue-950/40 p-4 border border-blue-200/70 dark:border-blue-900/60">
              <p className="text-xs text-blue-700 dark:text-blue-300">即將記錄結清：</p>
              <p className="text-lg font-extrabold text-blue-950 dark:text-white mt-1">
                {payerName} 付給 {receiverName} {formatTWD(balance.amountOwed)}
              </p>
              <p className="text-xs text-blue-700/80 dark:text-blue-300/80 mt-1">
                目前 {balance.unsettledCount} 筆未結明細將一併封存至歷史紀錄，餘額歸零。
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">誰先還錢？</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['A', 'B'] as UserSlot[]).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setPayer(slot)}
                      className={`py-2 rounded-xl text-xs font-bold border ${
                        payer === slot
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {slot === 'A' ? settings.userAName : settings.userBName} 還給{' '}
                      {slot === 'A' ? settings.userBName : settings.userAName}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">還款金額 (TWD)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="any"
                  required
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-base font-bold"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">日期</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">備註（選填）</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="如：LINE Pay 轉帳"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || (mode === 'full' && balance.amountOwed <= 0)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white py-3 text-sm font-bold transition disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Handshake className="w-4 h-4" />}
            {submitting ? '同步中…' : mode === 'full' ? '確認結清歸零並記錄' : '確認記錄部分還款'}
          </button>
        </form>
      )}
    </ModalBackdrop>
  );
}

/**
 * LINE 提醒付款 / 摘要分享彈窗
 */
export function LineShareModal({
  mode,
  settings,
  balance,
  unsettledExpenses,
  presetText,
  onClose,
}: {
  mode: 'reminder' | 'custom';
  settings: AppSettings;
  balance?: NetBalanceSummary;
  unsettledExpenses?: Expense[];
  presetText?: string;
  onClose: () => void;
}) {
  const [includeItems, setIncludeItems] = useState(true);
  const [includePaymentInfo, setIncludePaymentInfo] = useState(true);
  const [customGreeting, setCustomGreeting] = useState('');
  const [copied, setCopied] = useState(false);

  const messageText =
    mode === 'custom'
      ? presetText ?? ''
      : formatReminderMessage({
          settings,
          balance: balance!,
          unsettledExpenses: unsettledExpenses ?? [],
          includeItems,
          includePaymentInfo,
          customGreeting,
        });

  const handleCopy = async () => {
    await copyTextSafely(messageText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({ title: settings.appTitle, text: messageText });
    } catch {
      // 使用者取消分享
    }
  };

  return (
    <ModalBackdrop
      title={mode === 'reminder' ? '提醒付款與 LINE 分享' : '分享月度帳單摘要'}
      onClose={onClose}
    >
      <div className="space-y-4">
        {mode === 'reminder' && (
          <div className="space-y-2.5">
            <input
              type="text"
              value={customGreeting}
              onChange={(e) => setCustomGreeting(e.target.value)}
              placeholder="自訂提醒開頭語（留空使用預設提醒）"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-3 text-xs text-slate-700 dark:text-slate-200">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeItems}
                  onChange={(e) => setIncludeItems(e.target.checked)}
                  className="rounded accent-blue-600"
                />
                <span>附上未結明細</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePaymentInfo}
                  onChange={(e) => setIncludePaymentInfo(e.target.checked)}
                  className="rounded accent-blue-600"
                />
                <span>附上收款帳號 / LINE Pay</span>
              </label>
            </div>
          </div>
        )}

        <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed rounded-2xl bg-slate-50 dark:bg-slate-800/80 p-4 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 max-h-64 overflow-y-auto">
          {messageText}
        </pre>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 py-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            {copied ? '已複製到剪貼簿' : '一鍵複製文字'}
          </button>
          <button
            type="button"
            onClick={() => openLineShare(messageText)}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#06C755] hover:bg-[#05b34c] py-3 text-xs font-bold text-white shadow-sm transition"
          >
            <MessageCircle className="w-4 h-4" />
            直接傳送到 LINE
          </button>
        </div>
        {canNativeShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-950/70 text-blue-700 dark:text-blue-300 py-2.5 text-xs font-bold transition"
          >
            <Share2 className="w-4 h-4" />
            使用手機系統分享（選 LINE 聯絡人）
          </button>
        )}
      </div>
    </ModalBackdrop>
  );
}

/**
 * 編輯帳目彈窗
 */
export function EditExpenseModal({
  expense,
  settings,
  categories,
  currentUserSlot,
  submitting,
  onSubmit,
  onClose,
}: {
  expense: Expense;
  settings: AppSettings;
  categories: Category[];
  currentUserSlot: UserSlot;
  submitting: boolean;
  onSubmit: (draft: ExpenseDraftInput) => Promise<void>;
  onClose: () => void;
}) {
  return (
    <ModalBackdrop title="編輯消費明細" onClose={onClose}>
      <ExpenseFormCard
        settings={settings}
        categories={categories}
        currentUserSlot={currentUserSlot}
        initialExpense={expense}
        submitting={submitting}
        onSubmit={onSubmit}
        onCancel={onClose}
      />
    </ModalBackdrop>
  );
}

/**
 * 收據照片檢視彈窗
 */
export function ReceiptViewerModal({
  title,
  fileId,
  fetchImage,
  onClose,
}: {
  title: string;
  fileId: string;
  fetchImage: (fileId: string) => Promise<ReceiptImageData>;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageData, setImageData] = useState<ReceiptImageData | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchImage(fileId)
      .then((res) => {
        if (active) setImageData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : '無法讀取收據照片');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fileId, fetchImage]);

  return (
    <ModalBackdrop title={`收據照片：${title}`} onClose={onClose}>
      {loading && (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
          <p className="text-xs">正在從 Google Drive「Quan&Fang」資料夾載入收據…</p>
        </div>
      )}
      {error && (
        <div className="rounded-2xl bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-600 dark:text-red-300">
          {error}
        </div>
      )}
      {imageData && !loading && (
        <div className="space-y-3">
          <div className="rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <img
              src={imageData.dataUrl}
              alt={imageData.fileName}
              className="w-full max-h-[60vh] object-contain"
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="truncate mr-2">{imageData.fileName}</span>
            <a
              href={imageData.driveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              在 Drive 開啟
            </a>
          </div>
        </div>
      )}
    </ModalBackdrop>
  );
}
