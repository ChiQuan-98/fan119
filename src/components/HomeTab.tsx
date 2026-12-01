import { useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Handshake,
  PlusCircle,
  Sparkles,
} from 'lucide-react';
import type {
  AppSettings,
  Category,
  Expense,
  ExpenseDraftInput,
  NetBalanceSummary,
  TemplateItem,
  UserSlot,
} from '../types';
import { formatTWD } from '../utils/format';
import { ExpenseFormCard } from './ExpenseFormCard';
import { ExpenseItemCard } from './ExpenseItemCard';

interface HomeTabProps {
  settings: AppSettings;
  categories: Category[];
  templates: TemplateItem[];
  unsettledExpenses: Expense[];
  balance: NetBalanceSummary;
  currentUserSlot: UserSlot;
  submitting: boolean;
  onAddExpense: (draft: ExpenseDraftInput) => Promise<void>;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onViewReceipt: (fileId: string, title: string) => void;
  onOpenSettleModal: () => void;
  onOpenReminderModal: () => void;
  onGoToTemplateSettings: () => void;
}

export function HomeTab({
  settings,
  categories,
  templates,
  unsettledExpenses,
  balance,
  currentUserSlot,
  submitting,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onViewReceipt,
  onOpenSettleModal,
  onOpenReminderModal,
  onGoToTemplateSettings,
}: HomeTabProps) {
  const [appliedTemplate, setAppliedTemplate] = useState<TemplateItem | null>(null);

  const debtorName =
    balance.debtor === 'A' ? settings.userAName : balance.debtor === 'B' ? settings.userBName : '';
  const creditorName =
    balance.creditor === 'A'
      ? settings.userAName
      : balance.creditor === 'B'
        ? settings.userBName
        : '';

  const isSettled = !balance.debtor || balance.amountOwed <= 0;

  return (
    <div className="space-y-5">
      {/* 結餘狀態 Hero 卡片 */}
      <section
        className={`relative overflow-hidden rounded-3xl p-5 text-white shadow-lg transition ${
          isSettled
            ? 'bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 shadow-teal-500/20'
            : 'bg-gradient-to-br from-blue-600 via-blue-600 to-sky-500 shadow-blue-600/25'
        }`}
      >
        <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 blur-xl pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center justify-between text-xs text-white/80 font-medium">
            <span>目前累積未結帳務</span>
            <span>
              {balance.unsettledCount > 0
                ? `${balance.unsettledCount} 筆 · 共 ${formatTWD(balance.unsettledTotalSpend)}`
                : '無未結明細'}
            </span>
          </div>

          <div className="mt-3 mb-4">
            {isSettled ? (
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-7 h-7 text-white/95 shrink-0" />
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight">雙方帳務已兩清</h2>
                  <p className="text-xs text-white/80 mt-0.5">隨時可記下一筆新的日常消費</p>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium text-white/90">
                  {debtorName} 應給 {creditorName}
                </p>
                <p className="text-4xl font-extrabold tracking-tight mt-0.5">
                  {formatTWD(balance.amountOwed)}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenReminderModal}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white/18 hover:bg-white/25 backdrop-blur-sm border border-white/20 px-3 py-2.5 text-xs font-bold text-white transition active:scale-[0.98]"
            >
              <BellRing className="w-4 h-4" />
              <span>提醒付款 / LINE</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettleModal}
              disabled={isSettled && unsettledExpenses.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white text-blue-700 hover:bg-blue-50 px-3 py-2.5 text-xs font-bold shadow-sm transition active:scale-[0.98] disabled:opacity-50"
            >
              <Handshake className="w-4 h-4" />
              <span>結清 / 還款</span>
            </button>
          </div>
        </div>
      </section>

      {/* 常用項目快選列 */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>常用項目一鍵帶入</span>
          </div>
          <button
            type="button"
            onClick={onGoToTemplateSettings}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            自訂項目
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {templates.length === 0 ? (
            <button
              type="button"
              onClick={onGoToTemplateSettings}
              className="text-xs text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl px-3.5 py-2 hover:border-blue-400"
            >
              + 建立你的第一個常用項目（如房租、水電）
            </button>
          ) : (
            templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setAppliedTemplate(tpl)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 active:scale-[0.97] transition"
              >
                <span>{tpl.title}</span>
                {tpl.defaultAmount > 0 && (
                  <span className="text-[11px] font-bold text-slate-400">
                    {formatTWD(tpl.defaultAmount)}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </section>

      {/* 快速記帳表單 */}
      <ExpenseFormCard
        settings={settings}
        categories={categories}
        currentUserSlot={currentUserSlot}
        appliedTemplate={appliedTemplate}
        onClearAppliedTemplate={() => setAppliedTemplate(null)}
        onSubmit={onAddExpense}
        submitting={submitting}
      />

      {/* 未結明細清單 */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            未結明細 ({unsettledExpenses.length})
          </h3>
          {unsettledExpenses.length > 0 && (
            <span className="text-xs text-slate-400">點擊項目可展開編輯或看收據</span>
          )}
        </div>

        {unsettledExpenses.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 py-8 px-4 text-center">
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              目前沒有未結帳目 ✨
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              新增消費後會即時顯示在這裡，直到你們執行結清歸零。
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {unsettledExpenses.map((item) => (
              <ExpenseItemCard
                key={item.id}
                expense={item}
                settings={settings}
                categories={categories}
                onEdit={item.type === 'expense' ? onEditExpense : undefined}
                onDelete={onDeleteExpense}
                onViewReceipt={onViewReceipt}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
