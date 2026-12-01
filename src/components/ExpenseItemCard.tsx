import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Handshake,
  Image as ImageIcon,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { AppSettings, Category, Expense } from '../types';
import {
  formatDateShort,
  formatOriginalCurrency,
  formatTWD,
  getSplitTypeLabel,
} from '../utils/format';
import { getExpenseDebtEffect } from '../utils/splitCalculator';
import { CategoryIcon } from './CategoryIcon';

interface ExpenseItemCardProps {
  expense: Expense;
  settings: AppSettings;
  categories: Category[];
  batchChildren?: Expense[];
  onEdit?: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
  onViewReceipt: (fileId: string, title: string) => void;
}

export function ExpenseItemCard({
  expense,
  settings,
  categories,
  batchChildren,
  onEdit,
  onDelete,
  onViewReceipt,
}: ExpenseItemCardProps) {
  const [expanded, setExpanded] = useState(false);

  const payerName = expense.payer === 'A' ? settings.userAName : settings.userBName;
  const otherName = expense.payer === 'A' ? settings.userBName : settings.userAName;
  const cat = categories.find((c) => c.id === expense.category);
  const effect = getExpenseDebtEffect(expense);

  if (expense.type === 'settlement') {
    return (
      <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-3.5 transition">
        <div
          className="flex items-start justify-between gap-3 cursor-pointer"
          onClick={() => setExpanded((v) => !v)}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Handshake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-blue-950 dark:text-blue-100 leading-snug">
                {expense.status === 'settled' ? '結清紀錄' : '部分還款'}：{payerName} 已付給{' '}
                {otherName} {formatTWD(expense.amountTWD)}
              </p>
              <p className="text-xs text-blue-700/75 dark:text-blue-300/80 mt-0.5">
                {expense.date}
                {batchChildren && batchChildren.length > 0 ? ` · 含 ${batchChildren.length} 筆結清明細` : ''}
                {expense.note ? ` · ${expense.note}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-sm font-extrabold text-blue-700 dark:text-blue-300">
              {formatTWD(expense.amountTWD)}
            </span>
            {expanded ? (
              <ChevronUp className="w-4 h-4 text-blue-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-blue-500" />
            )}
          </div>
        </div>

        {expanded && (
          <div className="mt-3 pt-3 border-t border-blue-200/60 dark:border-blue-900/50 space-y-2">
            {batchChildren && batchChildren.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                  本次結清涵蓋明細：
                </p>
                {batchChildren.map((child) => (
                  <div
                    key={child.id}
                    className="flex items-center justify-between text-xs bg-white/80 dark:bg-slate-900/60 rounded-xl px-3 py-1.5"
                  >
                    <span className="text-slate-700 dark:text-slate-200 truncate mr-2">
                      {formatDateShort(child.date)} {child.title}
                    </span>
                    <span className="font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                      {child.payer === 'A' ? settings.userAName : settings.userBName}付{' '}
                      {formatTWD(child.amountTWD)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(expense);
                }}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                刪除結清紀錄
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-2xs transition hover:border-slate-300 dark:hover:border-slate-700">
      <div
        className="flex items-center justify-between gap-3 cursor-pointer"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
            style={{ backgroundColor: cat?.color ?? '#64748b' }}
          >
            <CategoryIcon icon={cat?.icon ?? 'Tag'} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {expense.title}
              </p>
              {expense.receiptFileId && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewReceipt(expense.receiptFileId, expense.title);
                  }}
                  className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-semibold hover:bg-emerald-100 shrink-0"
                  title="查看收據照片"
                >
                  <ImageIcon className="w-3 h-3" />
                  收據
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {formatDateShort(expense.date)} · {payerName}付 {formatTWD(expense.amountTWD)}
              {expense.currency !== 'TWD' && (
                <span className="ml-1 text-sky-600 dark:text-sky-400 font-medium">
                  ({formatOriginalCurrency(expense.originalAmount, expense.currency)})
                </span>
              )}{' '}
              · {getSplitTypeLabel(expense.splitType)}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          {effect.debtor && effect.creditor && effect.amount > 0 ? (
            <>
              <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {effect.debtor === 'A' ? settings.userAName : settings.userBName}欠
                {effect.creditor === 'A' ? settings.userAName : settings.userBName}
              </p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {formatTWD(effect.amount)}
              </p>
            </>
          ) : (
            <p className="text-xs font-medium text-slate-400">各自負擔</p>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
            <div>
              <span className="text-slate-400">{settings.userAName} 應負擔：</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {formatTWD(expense.shareA)}
              </span>
            </div>
            <div>
              <span className="text-slate-400">{settings.userBName} 應負擔：</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {formatTWD(expense.shareB)}
              </span>
            </div>
            <div>
              <span className="text-slate-400">分類：</span>
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {cat?.name ?? '其他'}
              </span>
            </div>
            <div>
              <span className="text-slate-400">狀態：</span>
              <span
                className={`font-semibold ${
                  expense.status === 'unsettled'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {expense.status === 'unsettled' ? '未結帳務' : '已結清'}
              </span>
            </div>
          </div>

          {expense.currency !== 'TWD' && (
            <p className="text-slate-500 dark:text-slate-400">
              外幣紀錄：{formatOriginalCurrency(expense.originalAmount, expense.currency)} × 匯率{' '}
              {expense.exchangeRate} = {formatTWD(expense.amountTWD)}
            </p>
          )}

          {expense.note && (
            <p className="text-slate-600 dark:text-slate-300 bg-slate-50/70 dark:bg-slate-800/40 rounded-xl px-3 py-2">
              備註：{expense.note}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-0.5">
            {expense.receiptFileId && (
              <button
                type="button"
                onClick={() => onViewReceipt(expense.receiptFileId, expense.title)}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 transition"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                查看收據
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(expense)}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 transition"
              >
                <Pencil className="w-3.5 h-3.5" />
                編輯
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(expense)}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              刪除
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
