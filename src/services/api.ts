import type {
  AppSettings,
  BootstrapData,
  Category,
  Expense,
  ExpenseDraftInput,
  ReceiptImageData,
  SettleUpInput,
  TemplateItem,
} from '../types';
import { mockApi } from './mockApi';

export const GAS_API_URL = (import.meta.env.VITE_GAS_API_URL || '').trim();
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

export function isCloudConfigured(): boolean {
  return Boolean(GAS_API_URL && GOOGLE_CLIENT_ID);
}

export class ApiError extends Error {
  code: string;
  constructor(message: string, code = 'UNKNOWN') {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export interface AuthCredentials {
  idToken?: string;
  sessionToken?: string;
  onSessionTokenIssued?: (token: string) => void;
}

type CredentialsProvider = () => AuthCredentials;

async function callGas<T>(
  action: string,
  getCreds: CredentialsProvider,
  payload?: unknown
): Promise<T> {
  if (!GAS_API_URL) {
    throw new ApiError('尚未設定 Google Apps Script 網址 (VITE_GAS_API_URL)', 'MISSING_CONFIG');
  }

  const creds = getCreds();
  const res = await fetch(GAS_API_URL, {
    method: 'POST',
    headers: {
      // 使用 text/plain 避開瀏覽器對 GAS Web App 的 CORS Preflight (OPTIONS)
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action,
      idToken: creds.idToken || undefined,
      sessionToken: creds.sessionToken || undefined,
      payload: payload ?? {},
    }),
  });

  if (!res.ok) {
    throw new ApiError(`連線失敗 (HTTP ${res.status})`, 'HTTP_ERROR');
  }

  const json = await res.json();
  if (!json.ok) {
    throw new ApiError(json.error || '操作失敗', json.code || 'API_ERROR');
  }
  if (typeof json.sessionToken === 'string' && json.sessionToken) {
    creds.onSessionTokenIssued?.(json.sessionToken);
  }
  return json.data as T;
}

export interface SplitApiClient {
  isDemo: boolean;
  bootstrap(): Promise<BootstrapData>;
  addExpense(input: ExpenseDraftInput): Promise<{ expense: Expense }>;
  updateExpense(input: ExpenseDraftInput & { id: string }): Promise<{ expense: Expense }>;
  deleteExpense(id: string): Promise<{ deletedId: string }>;
  settleUp(input: SettleUpInput): Promise<{ settlement: Expense; expenses: Expense[] }>;
  deleteSettlement(id: string, restoreBatch: boolean): Promise<{ expenses: Expense[] }>;
  saveTemplate(
    tpl: Omit<TemplateItem, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }
  ): Promise<{ templates: TemplateItem[] }>;
  deleteTemplate(id: string): Promise<{ templates: TemplateItem[] }>;
  saveCategory(
    cat: Omit<Category, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }
  ): Promise<{ categories: Category[] }>;
  deleteCategory(id: string): Promise<{ categories: Category[] }>;
  updateSettings(partial: Partial<AppSettings>): Promise<{ settings: AppSettings }>;
  getReceiptImage(fileId: string): Promise<ReceiptImageData>;
}

export function createApiClient(
  mode: 'cloud' | 'demo',
  getCreds: CredentialsProvider
): SplitApiClient {
  if (mode === 'demo') {
    return {
      isDemo: true,
      ...mockApi,
    };
  }

  return {
    isDemo: false,
    bootstrap: () => callGas<BootstrapData>('bootstrap', getCreds),
    addExpense: (input) => callGas<{ expense: Expense }>('addExpense', getCreds, input),
    updateExpense: (input) => callGas<{ expense: Expense }>('updateExpense', getCreds, input),
    deleteExpense: (id) => callGas<{ deletedId: string }>('deleteExpense', getCreds, { id }),
    settleUp: (input) => callGas<{ settlement: Expense; expenses: Expense[] }>('settleUp', getCreds, input),
    deleteSettlement: (id, restoreBatch) =>
      callGas<{ expenses: Expense[] }>('deleteSettlement', getCreds, { id, restoreBatch }),
    saveTemplate: (tpl) => callGas<{ templates: TemplateItem[] }>('saveTemplate', getCreds, tpl),
    deleteTemplate: (id) => callGas<{ templates: TemplateItem[] }>('deleteTemplate', getCreds, { id }),
    saveCategory: (cat) => callGas<{ categories: Category[] }>('saveCategory', getCreds, cat),
    deleteCategory: (id) => callGas<{ categories: Category[] }>('deleteCategory', getCreds, { id }),
    updateSettings: (partial) => callGas<{ settings: AppSettings }>('updateSettings', getCreds, partial),
    getReceiptImage: (fileId) => callGas<ReceiptImageData>('getReceiptImage', getCreds, { fileId }),
  };
}
