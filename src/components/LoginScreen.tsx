import { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Sparkles, Table2, Wallet } from 'lucide-react';
import { GOOGLE_CLIENT_ID, isCloudConfigured } from '../services/api';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            element: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              shape?: 'rectangular' | 'pill';
              width?: number;
              text?: 'signin_with' | 'continue_with';
              locale?: string;
            }
          ) => void;
          prompt?: () => void;
          disableAutoSelect?: () => void;
        };
      };
    };
  }
}

interface LoginScreenProps {
  onGoogleLogin: (idToken: string) => void;
  onEnterDemo: () => void;
  error?: string | null;
  loading?: boolean;
  autoLoggingIn?: boolean;
}

export function LoginScreen({
  onGoogleLogin,
  onEnterDemo,
  error,
  loading,
  autoLoggingIn = false,
}: LoginScreenProps) {
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const [gsiReady, setGsiReady] = useState(false);
  const cloudConfigured = isCloudConfigured();

  useEffect(() => {
    if (!cloudConfigured || !GOOGLE_CLIENT_ID || autoLoggingIn) return;

    let timer: number | undefined;
    const initGsi = () => {
      const gsi = window.google?.accounts?.id;
      if (gsi && googleBtnRef.current) {
        gsi.initialize({
          client_id: GOOGLE_CLIENT_ID,
          auto_select: true,
          callback: (resp) => {
            if (resp.credential) {
              onGoogleLogin(resp.credential);
            }
          },
        });
        googleBtnRef.current.innerHTML = '';
        gsi.renderButton(googleBtnRef.current, {
          theme: 'filled_blue',
          size: 'large',
          shape: 'pill',
          width: 280,
          text: 'signin_with',
          locale: 'zh_TW',
        });
        // 若使用者已曾登入過 Google，可嘗試靜默或一鍵快速登入
        if (!error) {
          gsi.prompt?.();
        }
        setGsiReady(true);
      } else {
        timer = window.setTimeout(initGsi, 250);
      }
    };

    initGsi();
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [cloudConfigured, onGoogleLogin, autoLoggingIn, error]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-blue-50 via-slate-50 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-xl shadow-blue-900/5 border border-slate-200/80 dark:border-slate-800 p-7 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/30 mb-5">
            <Wallet className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            銓 & 芳 雲端分帳
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            兩人專屬的日常分帳與收據管理，資料安全儲存於 Google 試算表與 Google Drive。
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
          <div className="flex items-center gap-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3 text-slate-600 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>雙人 Gmail 白名單保護</span>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3 text-slate-600 dark:text-slate-300">
            <Table2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Google 試算表永久保存</span>
          </div>
        </div>

        {error && (
          <div className="mt-5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 px-4 py-3 text-sm text-red-600 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="mt-7 flex flex-col items-center gap-3">
          {autoLoggingIn ? (
            <div className="py-4 text-center space-y-2">
              <div className="w-8 h-8 mx-auto rounded-full border-3 border-blue-600 border-t-transparent animate-spin" />
              <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                正在自動登入並同步 Google 試算表…
              </p>
            </div>
          ) : cloudConfigured ? (
            <>
              <div ref={googleBtnRef} className="min-h-[44px] flex items-center justify-center" />
              {!gsiReady && (
                <p className="text-xs text-slate-400">正在載入 Google 登入服務…</p>
              )}
              {loading ? (
                <p className="text-xs text-blue-600 dark:text-blue-400 animate-pulse">
                  正在驗證白名單並同步試算表資料…
                </p>
              ) : (
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  登入後會自動記住本裝置 30 天，下次開啟免重複選帳號
                </p>
              )}
            </>
          ) : (
            <div className="w-full rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 p-4 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              <p className="font-semibold mb-1">尚未設定雲端連線環境變數</p>
              <p>
                請依專案內的 <code className="font-mono font-semibold">SETUP_GUIDE.md</code> 設定{' '}
                <code className="font-mono">VITE_GAS_API_URL</code> 與{' '}
                <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code>。您也可以先透過下方 Demo 模式完整體驗介面與功能。
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onEnterDemo}
            disabled={loading}
            className="w-full mt-1 inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition active:scale-[0.98] bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {cloudConfigured ? '改用本機 Demo 模式預覽' : '進入本機 Demo 模式體驗'}
          </button>
        </div>
      </div>
    </div>
  );
}
