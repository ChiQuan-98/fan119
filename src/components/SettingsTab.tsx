import { useState } from 'react';
import {
  ExternalLink,
  FolderOpen,
  LogOut,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  AppSettings,
  Category,
  CurrentUser,
  SplitType,
  TemplateItem,
  ThemeMode,
  UserSlot,
} from '../types';
import { COLOR_OPTIONS, CategoryIcon, ICON_OPTIONS } from './CategoryIcon';
import { formatTWD } from '../utils/format';

interface SettingsTabProps {
  isDemo: boolean;
  currentUser: CurrentUser;
  spreadsheetUrl: string;
  receiptFolderName: string;
  settings: AppSettings;
  categories: Category[];
  templates: TemplateItem[];
  theme: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onSaveTemplate: (
    tpl: Omit<TemplateItem, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }
  ) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onSaveCategory: (
    cat: Omit<Category, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }
  ) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onLogout: () => void;
  onSwitchDemoUser?: (slot: UserSlot) => void;
  onResetDemo?: () => void;
}

export function SettingsTab({
  isDemo,
  currentUser,
  spreadsheetUrl,
  receiptFolderName,
  settings,
  categories,
  templates,
  theme,
  onChangeTheme,
  onUpdateSettings,
  onSaveTemplate,
  onDeleteTemplate,
  onSaveCategory,
  onDeleteCategory,
  onLogout,
  onSwitchDemoUser,
  onResetDemo,
}: SettingsTabProps) {
  const [appTitle, setAppTitle] = useState(settings.appTitle);
  const [userAName, setUserAName] = useState(settings.userAName);
  const [userBName, setUserBName] = useState(settings.userBName);
  const [userAPaymentInfo, setUserAPaymentInfo] = useState(settings.userAPaymentInfo);
  const [userBPaymentInfo, setUserBPaymentInfo] = useState(settings.userBPaymentInfo);
  const [roundingMode, setRoundingMode] = useState(settings.roundingMode);
  const [savingSettings, setSavingSettings] = useState(false);

  // 新增常用項目狀態
  const [showAddTpl, setShowAddTpl] = useState(false);
  const [tplTitle, setTplTitle] = useState('');
  const [tplCategory, setTplCategory] = useState(categories[0]?.id ?? 'other');
  const [tplAmount, setTplAmount] = useState('');
  const [tplPayer, setTplPayer] = useState<'self' | UserSlot>('self');
  const [tplSplit, setTplSplit] = useState<Exclude<SplitType, 'settlement'>>('equal');
  const [tplNote, setTplNote] = useState('');

  // 新增分類狀態
  const [showAddCat, setShowAddCat] = useState(false);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('Tag');
  const [catColor, setCatColor] = useState('#3b82f6');

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onUpdateSettings({
        appTitle: appTitle.trim() || '銓 & 芳 雲端分帳',
        userAName: userAName.trim() || 'A',
        userBName: userBName.trim() || 'B',
        userAPaymentInfo: userAPaymentInfo.trim(),
        userBPaymentInfo: userBPaymentInfo.trim(),
        roundingMode,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplTitle.trim()) return;
    await onSaveTemplate({
      title: tplTitle.trim(),
      category: tplCategory,
      defaultAmount: Number(tplAmount) || 0,
      currency: 'TWD',
      defaultPayer: tplPayer,
      splitType: tplSplit,
      note: tplNote.trim(),
    });
    setTplTitle('');
    setTplAmount('');
    setTplNote('');
    setShowAddTpl(false);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    await onSaveCategory({
      name: catName.trim(),
      icon: catIcon,
      color: catColor,
    });
    setCatName('');
    setShowAddCat(false);
  };

  return (
    <div className="space-y-4">
      {/* 帳號狀態卡 */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {currentUser.picture ? (
              <img
                src={currentUser.picture}
                alt={currentUser.name}
                className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold">
                {(currentUser.slot === 'A' ? settings.userAName : settings.userBName).slice(0, 1)}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {currentUser.slot === 'A' ? settings.userAName : settings.userBName}
                </p>
                <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 px-2 py-0.5 text-[10px] font-bold">
                  {isDemo ? 'Demo 模式' : `使用者 ${currentUser.slot}`}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">{currentUser.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            登出
          </button>
        </div>

        {isDemo && onSwitchDemoUser && onResetDemo && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 p-3 text-xs">
            <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-200 font-medium">
              <UserCheck className="w-4 h-4" />
              <span>Demo 體驗視角：</span>
              <button
                type="button"
                onClick={() => onSwitchDemoUser('A')}
                className={`px-2 py-0.5 rounded-lg font-bold ${
                  currentUser.slot === 'A'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white/70 dark:bg-slate-800 text-amber-800 dark:text-amber-200'
                }`}
              >
                {settings.userAName}
              </button>
              <button
                type="button"
                onClick={() => onSwitchDemoUser('B')}
                className={`px-2 py-0.5 rounded-lg font-bold ${
                  currentUser.slot === 'B'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white/70 dark:bg-slate-800 text-amber-800 dark:text-amber-200'
                }`}
              >
                {settings.userBName}
              </button>
            </div>
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300 hover:underline"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重置範例資料
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <a
            href={spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-3 py-2 text-xs font-semibold hover:bg-emerald-100 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            開啟 Google 試算表
          </a>
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-2 text-xs font-medium">
            <FolderOpen className="w-3.5 h-3.5" />
            收據資料夾：Google Drive / {receiptFolderName}
          </div>
        </div>
      </section>

      {/* 外觀主題 */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">外觀主題</h3>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'system', label: '跟隨系統', icon: Monitor },
              { id: 'light', label: '淺色模式', icon: Sun },
              { id: 'dark', label: '深色模式', icon: Moon },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTheme(id)}
              className={`flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-semibold border transition ${
                theme === id
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 帳本與雙人設定 */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-3.5"
      >
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">帳本與人員設定</h3>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            帳本標題
          </label>
          <input
            type="text"
            value={appTitle}
            onChange={(e) => setAppTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              使用者 A 暱稱
            </label>
            <input
              type="text"
              value={userAName}
              onChange={(e) => setUserAName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              使用者 B 暱稱
            </label>
            <input
              type="text"
              value={userBName}
              onChange={(e) => setUserBName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            {userAName || 'A'} 的收款資訊（選填，LINE 提醒付款時可一鍵附上）
          </label>
          <textarea
            rows={2}
            value={userAPaymentInfo}
            onChange={(e) => setUserAPaymentInfo(e.target.value)}
            placeholder="例如：銀行代碼與帳號、LINE Pay 轉帳提醒"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            {userBName || 'B'} 的收款資訊（選填）
          </label>
          <textarea
            rows={2}
            value={userBPaymentInfo}
            onChange={(e) => setUserBPaymentInfo(e.target.value)}
            placeholder="例如：銀行代碼與帳號、LINE Pay 轉帳提醒"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            金額小數進位方式
          </label>
          <select
            value={roundingMode}
            onChange={(e) => setRoundingMode(e.target.value as 'one_decimal' | 'integer')}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          >
            <option value="one_decimal">保留至小數點第一位（如 $1400.5）</option>
            <option value="integer">四捨五入至整數（如 $1401）</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={savingSettings}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white py-2.5 text-sm font-bold transition disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {savingSettings ? '儲存中…' : '儲存帳本設定'}
        </button>
      </form>

      {/* 自訂常用項目範本 */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">常用項目管理</h3>
            <p className="text-[11px] text-slate-400">出現在首頁快選列，點一下即可快速填入表單</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddTpl((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 px-3 py-1.5 text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            新增項目
          </button>
        </div>

        {showAddTpl && (
          <form
            onSubmit={handleCreateTemplate}
            className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 space-y-2.5 border border-slate-200 dark:border-slate-700"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="項目名稱（如：房租）"
                value={tplTitle}
                onChange={(e) => setTplTitle(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="0"
                placeholder="預設金額（可留空）"
                value={tplAmount}
                onChange={(e) => setTplAmount(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-xs"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={tplPayer}
                onChange={(e) => setTplPayer(e.target.value as 'self' | UserSlot)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-xs"
              >
                <option value="self">預設當前登入者</option>
                <option value="A">{settings.userAName} 付</option>
                <option value="B">{settings.userBName} 付</option>
              </select>
              <select
                value={tplSplit}
                onChange={(e) =>
                  setTplSplit(e.target.value as Exclude<SplitType, 'settlement'>)
                }
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-xs"
              >
                <option value="equal">兩人平分</option>
                <option value="full_for_other">全額代墊</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="預設備註（選填）"
              value={tplNote}
              onChange={(e) => setTplNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddTpl(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                加入常用
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {templates.map((tpl) => {
            const cat = categories.find((c) => c.id === tpl.category);
            return (
              <div
                key={tpl.id}
                className="flex items-center justify-between rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {tpl.title}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {cat?.name ?? '其他'}
                    {tpl.defaultAmount > 0 ? ` · 預設 ${formatTWD(tpl.defaultAmount)}` : ' · 金額自填'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteTemplate(tpl.id)}
                  className="p-2 text-slate-400 hover:text-red-500 rounded-xl transition"
                  title="刪除常用項目"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 消費分類管理 */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-200/80 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">消費分類管理</h3>
          <button
            type="button"
            onClick={() => setShowAddCat((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 px-3 py-1.5 text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            新增分類
          </button>
        </div>

        {showAddCat && (
          <form
            onSubmit={handleCreateCategory}
            className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 space-y-3 border border-slate-200 dark:border-slate-700"
          >
            <input
              type="text"
              required
              placeholder="分類名稱（如：寵物、咖啡）"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-1.5">
              {ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setCatIcon(ic)}
                  className={`p-2 rounded-xl border ${
                    catIcon === ic
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <CategoryIcon icon={ic} className="w-4 h-4" />
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setCatColor(col)}
                  className={`w-6 h-6 rounded-full transition ${
                    catColor === col ? 'ring-2 ring-offset-2 ring-blue-500 scale-110' : ''
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCat(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                新增分類
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-2 gap-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 px-3 py-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: cat.color }}
                >
                  <CategoryIcon icon={cat.icon} className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {cat.name}
                </span>
              </div>
              {categories.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteCategory(cat.id)}
                  className="p-1 text-slate-400 hover:text-red-500"
                  title="刪除分類"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
