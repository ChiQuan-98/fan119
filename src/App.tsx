import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  ListFilter,
  PlusCircle,
  RefreshCw,
  Settings,
} from 'lucide-react';
import type {
  AppSettings,
  BootstrapData,
  Category,
  Expense,
  ExpenseDraftInput,
  SettleUpInput,
  TemplateItem,
  ThemeMode,
  UserSlot,
} from './types';
import { ApiError, createApiClient, type SplitApiClient } from './services/api';
import { mockApi } from './services/mockApi';
import { buildMonthlyStats, calculateNetBalance } from './utils/splitCalculator';
import { formatMonthlySummaryMessage } from './utils/lineMessage';
import { LoginScreen } from './components/LoginScreen';
import { HomeTab } from './components/HomeTab';
import { HistoryTab } from './components/HistoryTab';
import { StatsTab } from './components/StatsTab';
import { SettingsTab } from './components/SettingsTab';
import {
  EditExpenseModal,
  LineShareModal,
  ReceiptViewerModal,
  SettleUpModal,
} from './components/Modals';

type ActiveTab = 'home' | 'history' | 'stats' | 'settings';

const SESSION_TOKEN_STORAGE_KEY = 'quan_fang_session_token_v1';
const MODE_STORAGE_KEY = 'quan_fang_session_mode_v1';
const THEME_STORAGE_KEY = 'quan_fang_theme_mode';

export function App() {
  const credsRef = useRef<{ idToken: string; sessionToken: string }>({
    idToken: '',
    sessionToken: localStorage.getItem(SESSION_TOKEN_STORAGE_KEY) || '',
  });
  const [sessionMode, setSessionMode] = useState<'none' | 'cloud' | 'demo'>(() => {
    const savedMode = localStorage.getItem(MODE_STORAGE_KEY);
    if (savedMode === 'cloud' && localStorage.getItem(SESSION_TOKEN_STORAGE_KEY)) {
      return 'cloud';
    }
    if (savedMode === 'demo') return 'demo';
    return 'none';
  });

  const [data, setData] = useState<BootstrapData | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [historyExtFilter, setHistoryExtFilter] = useState<{
    month: string;
    category: string;
  }>({ month: 'all', category: 'all' });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    return 'system';
  });

  // 彈窗狀態
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [lineModalState, setLineModalState] = useState<
    { mode: 'reminder' } | { mode: 'custom'; text: string } | null
  >(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<{ fileId: string; title: string } | null>(
    null
  );

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // 套用淺色 / 深色主題
  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && mq.matches);
      root.classList.toggle('dark', isDark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  const handleSessionTokenIssued = useCallback((nextToken: string) => {
    localStorage.setItem(SESSION_TOKEN_STORAGE_KEY, nextToken);
    localStorage.setItem(MODE_STORAGE_KEY, 'cloud');
    // 同步更新 Ref 而不重建 api 實例，避免登入後重複觸發 bootstrap
    credsRef.current = { idToken: '', sessionToken: nextToken };
  }, []);

  const api: SplitApiClient | null = useMemo(() => {
    if (sessionMode === 'none') return null;
    return createApiClient(sessionMode, () => ({
      idToken: credsRef.current.idToken || undefined,
      sessionToken: credsRef.current.sessionToken || undefined,
      onSessionTokenIssued: handleSessionTokenIssued,
    }));
  }, [sessionMode, handleSessionTokenIssued]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
    localStorage.removeItem(MODE_STORAGE_KEY);
    window.google?.accounts?.id?.disableAutoSelect?.();
    credsRef.current = { idToken: '', sessionToken: '' };
    setSessionMode('none');
    setData(null);
    setActiveTab('home');
  }, []);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.code === 'TOKEN_EXPIRED') {
        handleLogout();
        setAuthError('Google 登入憑證已過期，請重新點擊登入');
        return;
      }
      const msg = err instanceof Error ? err.message : '操作發生錯誤，請稍後再試';
      showToast(msg, 'error');
    },
    [handleLogout, showToast]
  );

  const loadBootstrap = useCallback(
    async (client: SplitApiClient) => {
      setLoading(true);
      setAuthError(null);
      try {
        const res = await client.bootstrap();
        setData(res);
        document.title = res.settings.appTitle;
      } catch (err) {
        if (err instanceof ApiError) {
          setAuthError(err.message);
          if (
            err.code === 'UNAUTHORIZED_EMAIL' ||
            err.code === 'TOKEN_EXPIRED' ||
            err.code === 'INVALID_AUDIENCE'
          ) {
            handleLogout();
          }
        } else {
          setAuthError(err instanceof Error ? err.message : '無法連線至後端 API');
        }
      } finally {
        setLoading(false);
      }
    },
    [handleLogout]
  );

  useEffect(() => {
    if (api) {
      loadBootstrap(api);
    }
  }, [api, loadBootstrap]);

  const handleGoogleLogin = useCallback((token: string) => {
    credsRef.current = { idToken: token, sessionToken: '' };
    setSessionMode('cloud');
  }, []);

  const handleEnterDemo = useCallback(() => {
    localStorage.setItem(MODE_STORAGE_KEY, 'demo');
    setSessionMode('demo');
  }, []);

  const balance = useMemo(() => {
    if (!data) {
      return {
        netBalance: 0,
        debtor: null,
        creditor: null,
        amountOwed: 0,
        unsettledCount: 0,
        unsettledTotalSpend: 0,
      };
    }
    return calculateNetBalance(data.expenses, data.settings.roundingMode);
  }, [data]);

  const unsettledExpenses = useMemo(() => {
    if (!data) return [];
    return data.expenses
      .filter((e) => e.status === 'unsettled')
      .sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return a.createdAt < b.createdAt ? 1 : -1;
      });
  }, [data]);

  // CRUD 處理函式
  const handleAddExpense = async (draft: ExpenseDraftInput) => {
    if (!api) return;
    setSubmitting(true);
    try {
      const res = await api.addExpense(draft);
      setData((prev) => (prev ? { ...prev, expenses: [...prev.expenses, res.expense] } : prev));
      showToast('已新增消費並同步至 Google 試算表');
    } catch (err) {
      handleApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateExpense = async (draft: ExpenseDraftInput) => {
    if (!api || !draft.id) return;
    setSubmitting(true);
    try {
      const res = await api.updateExpense({ ...draft, id: draft.id });
      setData((prev) =>
        prev
          ? {
              ...prev,
              expenses: prev.expenses.map((e) => (e.id === res.expense.id ? res.expense : e)),
            }
          : prev
      );
      setEditingExpense(null);
      showToast('已更新帳目內容');
    } catch (err) {
      handleApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExpense = async (expense: Expense) => {
    if (!api) return;
    if (expense.type === 'settlement') {
      const restore = window.confirm(
        '確定要刪除這筆結清紀錄嗎？\n\n按「確定」將會把該次結清歸檔的明細還原為「未結明細」；若不想刪除請按取消。'
      );
      if (!restore) return;
      try {
        const res = await api.deleteSettlement(expense.id, true);
        setData((prev) => (prev ? { ...prev, expenses: res.expenses } : prev));
        showToast('已刪除結清紀錄並還原該批明細');
      } catch (err) {
        handleApiError(err);
      }
      return;
    }

    if (!window.confirm(`確定要刪除「${expense.title}」這筆紀錄嗎？`)) return;
    try {
      await api.deleteExpense(expense.id);
      setData((prev) =>
        prev ? { ...prev, expenses: prev.expenses.filter((e) => e.id !== expense.id) } : prev
      );
      showToast('已刪除該筆紀錄');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSettleUp = async (input: SettleUpInput) => {
    if (!api) return;
    try {
      const res = await api.settleUp(input);
      setData((prev) => (prev ? { ...prev, expenses: res.expenses } : prev));
      showToast(input.mode === 'full' ? '已完成帳務結清歸零！' : '已記錄部分還款');
    } catch (err) {
      handleApiError(err);
      throw err;
    }
  };

  const handleUpdateSettings = async (partial: Partial<AppSettings>) => {
    if (!api) return;
    try {
      const res = await api.updateSettings(partial);
      setData((prev) => (prev ? { ...prev, settings: res.settings } : prev));
      document.title = res.settings.appTitle;
      showToast('已儲存帳本設定');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveTemplate = async (
    tpl: Omit<TemplateItem, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }
  ) => {
    if (!api) return;
    try {
      const res = await api.saveTemplate(tpl);
      setData((prev) => (prev ? { ...prev, templates: res.templates } : prev));
      showToast('已更新常用項目');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!api) return;
    try {
      const res = await api.deleteTemplate(id);
      setData((prev) => (prev ? { ...prev, templates: res.templates } : prev));
      showToast('已移除常用項目');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSaveCategory = async (
    cat: Omit<Category, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }
  ) => {
    if (!api) return;
    try {
      const res = await api.saveCategory(cat);
      setData((prev) => (prev ? { ...prev, categories: res.categories } : prev));
      showToast('已更新消費分類');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!api) return;
    try {
      const res = await api.deleteCategory(id);
      setData((prev) => (prev ? { ...prev, categories: res.categories } : prev));
      showToast('已刪除分類');
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleSwitchDemoUser = (slot: UserSlot) => {
    mockApi.switchDemoUser(slot);
    if (api) loadBootstrap(api);
  };

  const handleResetDemo = () => {
    if (!window.confirm('確定要將 Demo 範例資料恢復預設嗎？')) return;
    mockApi.resetDemo();
    if (api) loadBootstrap(api);
    showToast('已重置 Demo 範例資料');
  };

  // 未登入或載入初始資料中
  if (sessionMode === 'none' || !data) {
    return (
      <LoginScreen
        onGoogleLogin={handleGoogleLogin}
        onEnterDemo={handleEnterDemo}
        error={authError}
        loading={loading}
        autoLoggingIn={sessionMode !== 'none' && loading}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24">
      {/* 頂部精簡導覽列 */}
      <header className="sticky top-0 z-30 bg-slate-100/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-base font-extrabold tracking-tight truncate">
              {data.settings.appTitle}
            </h1>
            {sessionMode === 'demo' && (
              <span className="shrink-0 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 px-2 py-0.5 text-[10px] font-bold">
                DEMO
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {data.currentUser.slot === 'A' ? data.settings.userAName : data.settings.userBName}
            </span>
            <button
              type="button"
              onClick={() => api && loadBootstrap(api)}
              disabled={loading}
              className="p-2 rounded-xl text-slate-500 hover:bg-white dark:hover:bg-slate-800 hover:text-blue-600 transition"
              title="重新同步 Google 試算表"
              aria-label="重新同步"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* 主內容區 */}
      <main className="max-w-lg mx-auto px-4 pt-4">
        {activeTab === 'home' && (
          <HomeTab
            settings={data.settings}
            categories={data.categories}
            templates={data.templates}
            unsettledExpenses={unsettledExpenses}
            balance={balance}
            currentUserSlot={data.currentUser.slot}
            submitting={submitting}
            onAddExpense={handleAddExpense}
            onEditExpense={setEditingExpense}
            onDeleteExpense={handleDeleteExpense}
            onViewReceipt={(fileId, title) => setViewingReceipt({ fileId, title })}
            onOpenSettleModal={() => setShowSettleModal(true)}
            onOpenReminderModal={() => setLineModalState({ mode: 'reminder' })}
            onGoToTemplateSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryTab
            expenses={data.expenses}
            settings={data.settings}
            categories={data.categories}
            initialMonthFilter={historyExtFilter.month}
            initialCategoryFilter={historyExtFilter.category}
            onClearExternalFilter={() => setHistoryExtFilter({ month: 'all', category: 'all' })}
            onEditExpense={setEditingExpense}
            onDeleteExpense={handleDeleteExpense}
            onViewReceipt={(fileId, title) => setViewingReceipt({ fileId, title })}
          />
        )}

        {activeTab === 'stats' && (
          <StatsTab
            expenses={data.expenses}
            categories={data.categories}
            settings={data.settings}
            onSelectCategoryFilter={(ym, catId) => {
              setHistoryExtFilter({ month: ym, category: catId });
              setActiveTab('history');
            }}
            onShareMonthlySummary={(ym) => {
              const monthly = buildMonthlyStats(
                data.expenses,
                data.categories,
                ym,
                data.settings.roundingMode
              );
              setLineModalState({
                mode: 'custom',
                text: formatMonthlySummaryMessage(data.settings, monthly),
              });
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            isDemo={sessionMode === 'demo'}
            currentUser={data.currentUser}
            spreadsheetUrl={data.spreadsheetUrl}
            receiptFolderName={data.receiptFolderName}
            settings={data.settings}
            categories={data.categories}
            templates={data.templates}
            theme={theme}
            onChangeTheme={setTheme}
            onUpdateSettings={handleUpdateSettings}
            onSaveTemplate={handleSaveTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onSaveCategory={handleSaveCategory}
            onDeleteCategory={handleDeleteCategory}
            onLogout={handleLogout}
            onSwitchDemoUser={sessionMode === 'demo' ? handleSwitchDemoUser : undefined}
            onResetDemo={sessionMode === 'demo' ? handleResetDemo : undefined}
          />
        )}
      </main>

      {/* Toast 浮動提示 */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4">
          <div
            className={`rounded-2xl px-4 py-2.5 text-xs font-bold shadow-lg text-white ${
              toast.tone === 'error' ? 'bg-red-600' : 'bg-slate-900 dark:bg-blue-600'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* 底部 4 分頁導覽列 */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/92 dark:bg-slate-900/92 backdrop-blur-lg border-t border-slate-200/80 dark:border-slate-800 pb-safe">
        <div className="max-w-lg mx-auto grid grid-cols-4 px-2 pt-2">
          {(
            [
              { id: 'home', label: '記帳', icon: PlusCircle },
              { id: 'history', label: '明細', icon: ListFilter },
              { id: 'stats', label: '統計', icon: BarChart3 },
              { id: 'settings', label: '設定', icon: Settings },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-1 py-1 rounded-2xl transition ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-2'}`} />
                <span className="text-[11px] font-bold">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* 彈窗群組 */}
      {showSettleModal && (
        <SettleUpModal
          settings={data.settings}
          balance={balance}
          onConfirm={handleSettleUp}
          onClose={() => setShowSettleModal(false)}
        />
      )}

      {lineModalState && (
        <LineShareModal
          mode={lineModalState.mode}
          settings={data.settings}
          balance={balance}
          unsettledExpenses={unsettledExpenses}
          presetText={lineModalState.mode === 'custom' ? lineModalState.text : undefined}
          onClose={() => setLineModalState(null)}
        />
      )}

      {editingExpense && (
        <EditExpenseModal
          expense={editingExpense}
          settings={data.settings}
          categories={data.categories}
          currentUserSlot={data.currentUser.slot}
          submitting={submitting}
          onSubmit={handleUpdateExpense}
          onClose={() => setEditingExpense(null)}
        />
      )}

      {viewingReceipt && api && (
        <ReceiptViewerModal
          title={viewingReceipt.title}
          fileId={viewingReceipt.fileId}
          fetchImage={(fid) => api.getReceiptImage(fid)}
          onClose={() => setViewingReceipt(null)}
        />
      )}
    </div>
  );
}

export default App;
