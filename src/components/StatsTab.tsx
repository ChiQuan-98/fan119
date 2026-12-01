import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Share2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppSettings, Category, Expense } from '../types';
import { buildMonthlyStats } from '../utils/splitCalculator';
import { formatTWD, getCurrentYearMonth } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface StatsTabProps {
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  onSelectCategoryFilter: (yearMonth: string, categoryId: string) => void;
  onShareMonthlySummary: (yearMonth: string) => void;
}

function shiftYearMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function StatsTab({
  expenses,
  categories,
  settings,
  onSelectCategoryFilter,
  onShareMonthlySummary,
}: StatsTabProps) {
  const [yearMonth, setYearMonth] = useState(getCurrentYearMonth());

  const stats = useMemo(
    () => buildMonthlyStats(expenses, categories, yearMonth, settings.roundingMode),
    [expenses, categories, yearMonth, settings.roundingMode]
  );

  const [yearLabel, monthLabel] = yearMonth.split('-');

  return (
    <div className="space-y-4">
      {/* 月份切換與分享列 */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 shadow-sm border border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setYearMonth((m) => shiftYearMonth(m, -1))}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
            aria-label="上個月"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-base font-bold text-slate-900 dark:text-white min-w-[116px] text-center">
            {yearLabel} 年 {Number(monthLabel)} 月
          </span>
          <button
            type="button"
            onClick={() => setYearMonth((m) => shiftYearMonth(m, 1))}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
            aria-label="下個月"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onShareMonthlySummary(yearMonth)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-3 py-2 text-xs font-bold hover:bg-emerald-100 transition"
        >
          <Share2 className="w-3.5 h-3.5" />
          分享月報
        </button>
      </div>

      {/* 本月總支出與雙方對比 */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">本月共同消費總計</p>
            <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-0.5">
              {formatTWD(stats.totalSpend)}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
            共 {stats.expenseCount} 筆消費
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 p-3.5 border border-blue-100 dark:border-blue-900/50">
            <p className="text-xs font-bold text-blue-700 dark:text-blue-300">
              {settings.userAName}
            </p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
              {formatTWD(stats.paidByA)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              實付金額 · 應負擔 {formatTWD(stats.shareOfA)}
            </p>
          </div>

          <div className="rounded-2xl bg-pink-50/70 dark:bg-pink-950/30 p-3.5 border border-pink-100 dark:border-pink-900/50">
            <p className="text-xs font-bold text-pink-700 dark:text-pink-300">
              {settings.userBName}
            </p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
              {formatTWD(stats.paidByB)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              實付金額 · 應負擔 {formatTWD(stats.shareOfB)}
            </p>
          </div>
        </div>
      </div>

      {/* 分類佔比圓餅圖與排行 */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">分類消費佔比</h3>
          <span className="text-[11px] text-slate-400">點擊分類可查看對應明細</span>
        </div>

        {stats.byCategory.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">本月尚無消費紀錄</div>
        ) : (
          <>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.byCategory}
                    dataKey="amount"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={3}
                  >
                    {stats.byCategory.map((entry) => (
                      <Cell key={entry.categoryId} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) => [formatTWD(val), '消費金額']}
                    contentStyle={{
                      borderRadius: '14px',
                      border: 'none',
                      boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2">
              {stats.byCategory.map((item) => (
                <button
                  key={item.categoryId}
                  type="button"
                  onClick={() => onSelectCategoryFilter(yearMonth, item.categoryId)}
                  className="w-full flex items-center justify-between rounded-2xl px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: item.color }}
                    >
                      <CategoryIcon icon={item.icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {item.count} 筆 · 佔 {item.percentage}%
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-slate-900 dark:text-white shrink-0">
                    {formatTWD(item.amount)}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 近 6 個月消費趨勢 */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">近 6 個月消費趨勢</h3>
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              {settings.userAName}實付
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
              {settings.userBName}實付
            </span>
          </div>
        </div>

        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.trend6Months} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(val: number, name: string) => [formatTWD(val), name]}
                contentStyle={{
                  borderRadius: '14px',
                  border: 'none',
                  boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="paidByA" name={`${settings.userAName}實付`} stackId="a" fill="#3b82f6" radius={[0, 0, 6, 6]} />
              <Bar dataKey="paidByB" name={`${settings.userBName}實付`} stackId="a" fill="#ec4899" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
