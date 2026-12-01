export type UserSlot = 'A' | 'B';

export type SplitType = 'equal' | 'full_for_other' | 'custom_amount' | 'custom_ratio' | 'settlement';

export type ExpenseType = 'expense' | 'settlement';

export type ExpenseStatus = 'unsettled' | 'settled';

export type RoundingMode = 'one_decimal' | 'integer';

export type ThemeMode = 'system' | 'light' | 'dark';

export type CurrencyCode = 'TWD' | 'JPY' | 'USD' | 'KRW' | 'EUR' | 'HKD' | 'GBP' | 'THB';

export interface CurrentUser {
  slot: UserSlot;
  email: string;
  name: string;
  picture?: string;
}

export interface AppSettings {
  appTitle: string;
  userAName: string;
  userBName: string;
  userAPaymentInfo: string;
  userBPaymentInfo: string;
  roundingMode: RoundingMode;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  sortOrder: number;
}

export interface TemplateItem {
  id: string;
  title: string;
  category: string;
  defaultAmount: number;
  currency: CurrencyCode | string;
  defaultPayer: UserSlot | 'self';
  splitType: Exclude<SplitType, 'settlement'>;
  customShareA?: number;
  note: string;
  sortOrder: number;
}

export interface Expense {
  id: string;
  type: ExpenseType;
  date: string; // YYYY-MM-DD
  title: string;
  category: string;
  currency: CurrencyCode | string;
  originalAmount: number;
  exchangeRate: number;
  amountTWD: number;
  payer: UserSlot;
  splitType: SplitType;
  shareA: number;
  shareB: number;
  status: ExpenseStatus;
  settlementBatchId: string;
  note: string;
  receiptFileId: string;
  createdBy: UserSlot;
  createdAt: string;
  updatedAt: string;
}

export interface BootstrapData {
  sessionToken?: string;
  currentUser: CurrentUser;
  spreadsheetUrl: string;
  receiptFolderName: string;
  settings: AppSettings;
  categories: Category[];
  templates: TemplateItem[];
  expenses: Expense[];
}

export interface ExpenseDraftInput {
  id?: string;
  date: string;
  title: string;
  category: string;
  currency: string;
  originalAmount: number;
  exchangeRate: number;
  amountTWD: number;
  payer: UserSlot;
  splitType: Exclude<SplitType, 'settlement'>;
  shareA: number;
  shareB: number;
  note: string;
  receiptImageBase64?: string;
  removeReceipt?: boolean;
}

export interface SettleUpInput {
  mode: 'full' | 'partial';
  payer: UserSlot;
  amountTWD: number;
  date: string;
  title?: string;
  note?: string;
}

export interface ReceiptImageData {
  fileId: string;
  fileName: string;
  dataUrl: string;
  driveUrl: string;
}

export interface NetBalanceSummary {
  /** 正數：B 欠 A；負數：A 欠 B；0：兩清 */
  netBalance: number;
  debtor: UserSlot | null;
  creditor: UserSlot | null;
  amountOwed: number;
  unsettledCount: number;
  unsettledTotalSpend: number;
}

export interface CategoryStatItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface MonthlyTrendItem {
  month: string; // YYYY-MM
  label: string; // M月
  total: number;
  paidByA: number;
  paidByB: number;
}

export interface MonthlyStats {
  yearMonth: string;
  totalSpend: number;
  expenseCount: number;
  paidByA: number;
  paidByB: number;
  shareOfA: number;
  shareOfB: number;
  byCategory: CategoryStatItem[];
  trend6Months: MonthlyTrendItem[];
}
