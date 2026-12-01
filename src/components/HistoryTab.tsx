import { useMemo, useState } from 'react';
import { Filter, Search, X } from 'lucide-react';
import type { AppSettings, Category, Expense } from '../types';
import { formatTWD } from '../utils/format';
import { ExpenseItemCard } from './ExpenseItemCard';

interface HistoryTabProps {
  expenses: Expense[];
  settings: AppSettings;
  categories: Category[];
  initialMonthFilter?: string;
  initialCategoryFilter?: string;
  onClearExternalFilter?: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onViewReceipt: (fileId: string, title: string) => void;
}

type StatusFilter = 'all' | 'unsettled' | 'settled' | 'settlements';

export function HistoryTab({
  expenses,
  settings,
  categories,
  initialMonthFilter = 'all',
  initialCategoryFilter = 'all',
  onClearExternalFilter,
  onEditExpense,
  onDeleteExpense,
  onViewReceipt,
}: HistoryTabProps) {
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [monthFilter, setMonthFilter] = useState(initialMonthFilter);
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryFilter);
  const [payerFilter, setPayerFilter] = useState<'all' | 'A' | 'B'>('all');

  // 同步外部傳入篩選（例如從統計頁點擊某分類）
  useMemo(() => {
    if (initialMonthFilter !== 'all') setMonthFilter(initialMonthFilter);
    if (initialCategoryFilter !== 'all') setCategoryFilter(initialCategoryFilter);
  }, [initialMonthFilter, initialCategoryFilter]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    expenses.forEach((e) => {
      if (e.date && e.date.length >= 7) set.add(e.date.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
  }, [expenses]);

  const batchChildrenMap = useMemo(() => {
    const map = new Map<string, Expense[]>();
    expenses.forEach((e) => {
      if (e.type === 'expense' && e.settlementBatchId) {
        const arr = map.get(e.settlementBatchId) ?? [];
        arr.push(e);
        map.set(e.settlementBatchId, arr);
      }
    });
    return map;
  }, [expenses]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return [...expenses]
      .filter((item) => {
        if (statusFilter === 'unsettled' && item.status !== 'unsettled') return false;
        if (statusFilter === 'settled' && (item.status !== 'settled' || item.type !== 'expense'))
          return false;
        if (statusFilter === 'settlements' && item.type !== 'settlement') return false;

        if (monthFilter !== 'all' && !item.date.startsWith(monthFilter)) return false;
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (payerFilter !== 'all' && item.payer !== payerFilter) return false;

        if (q) {
          const hay = `${item.title} ${item.note} ${item.currency}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return a.createdAt < b.createdAt ? 1 : -1;
      });
  }, [expenses, keyword, statusFilter, monthFilter, categoryFilter, payerFilter]);

  const summary = useMemo(() => {
    const realExpenses = filtered.filter((e) => e.type === 'expense');
    const total = realExpenses.reduce((acc, cur) => acc + cur.amountTWD, 0);
    return { count: filtered.length, expenseCount: realExpenses.length, total };
  }, [filtered]);

  const hasActiveFilters =
    keyword.trim() !== '' ||
    statusFilter !== 'all' ||
    monthFilter !== 'all' ||
    categoryFilter !== 'all' ||
    payerFilter !== 'all';

  const resetFilters = () => {
    setKeyword('');
    setStatusFilter('all');
    setMonthFilter('all');
    setCategoryFilter('all');
    setPayerFilter('all');
    onClearExternalFilter?.();
  };

  return (
    <div className="space-y-4">
      {/* 搜尋與篩選控制卡 */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜尋品項、備註或幣別（如 JPY）…"
            className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 pl-10 pr-9 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          {keyword && (
            <button
              type="button"
              onClick={() => setKeyword('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 狀態膠囊篩選 */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: '全部紀錄' },
              { id: 'unsettled', label: '未結明細' },
              { id: 'settled', label: '已結消費' },
              { id: 'settlements', label: '結清紀錄' },
            ] as { id: StatusFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 月份 / 分類 / 付款人下拉 */}
        <div className="grid grid-cols-3 gap-2">
          <select
            aria-label="月份篩選"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="all">所有月份</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="分類篩選"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="all">所有分類</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="付款人篩選"
            value={payerFilter}
            onChange={(e) => setPayerFilter(e.target.value as 'all' | 'A' | 'B')}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="all">全部付款人</option>
            <option value="A">{settings.userAName} 付的</option>
            <option value="B">{settings.userBName} 付的</option>
          </select>
        </div>

        <div className="flex items-center justify-between pt-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" />
            共 {summary.count} 筆（消費合計 {formatTWD(summary.total)}）
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
            >
              清除篩選
            </button>
          )}
        </div>
      </div>

      {/* 明細清單 */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 py-12 px-4 text-center">
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            找不到符合條件的帳目
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              顯示全部紀錄
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => (
            <ExpenseItemCard
              key={item.id}
              expense={item}
              settings={settings}
              categories={categories}
              batchChildren={
                item.type === 'settlement' ? batchChildrenMap.get(item.id) : undefined
              }
              onEdit={item.type === 'expense' ? onEditExpense : undefined}
              onDelete={onDeleteExpense}
              onViewReceipt={onViewReceipt}
            />
          ))}
        </div>
      )}
    </div>
  );
}
