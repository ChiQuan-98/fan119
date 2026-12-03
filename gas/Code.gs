/**
 * 銓 & 芳 雲端分帳 - Google Apps Script 後端 API
 *
 * 使用方式：
 * 1. 建立一份 Google 試算表，點選「擴充功能 > Apps Script」
 * 2. 將本檔案全部程式碼貼入 Code.gs 並儲存
 * 3. 在左側「專案設定 > 指令碼屬性」新增：
 *    - GOOGLE_CLIENT_ID : 你的 Google OAuth 2.0 Web Client ID
 *    - USER_A_EMAIL     : 使用者 A 的 Gmail（例如 銓）
 *    - USER_B_EMAIL     : 使用者 B 的 Gmail（例如 芳）
 * 4. 在上方函式選單選擇 `setupSheets` 並按「執行」，完成授權與初始化
 *    （會自動建立 4 個工作表，並在 Google Drive 建立 `Quan&Fang` 照片資料夾）
 * 5. 點選右上角「部署 > 新增部署作業 > 網頁應用程式」：
 *    - 執行身分：我（試算表擁有者）
 *    - 誰可以存取：所有人（實際存取由本程式碼內建的 Google 帳號白名單把關）
 */

const SHEET_NAMES = {
  EXPENSES: 'Expenses',
  TEMPLATES: 'Templates',
  CATEGORIES: 'Categories',
  SETTINGS: 'Settings',
};

const RECEIPT_FOLDER_NAME = 'Quan&Fang';

const HEADERS = {
  Expenses: [
    'id',
    'type',
    'date',
    'title',
    'category',
    'currency',
    'originalAmount',
    'exchangeRate',
    'amountTWD',
    'payer',
    'splitType',
    'shareA',
    'shareB',
    'status',
    'settlementBatchId',
    'note',
    'receiptFileId',
    'createdBy',
    'createdAt',
    'updatedAt',
  ],
  Templates: [
    'id',
    'title',
    'category',
    'defaultAmount',
    'currency',
    'defaultPayer',
    'splitType',
    'customShareA',
    'note',
    'sortOrder',
  ],
  Categories: ['id', 'name', 'icon', 'color', 'sortOrder'],
  Settings: ['key', 'value'],
};

const DEFAULT_CATEGORIES = [
  ['food', '餐飲美食', 'Utensils', '#f97316', 1],
  ['grocery', '採買日用', 'ShoppingBag', '#10b981', 2],
  ['transport', '交通油錢', 'Car', '#3b82f6', 3],
  ['housing', '居家水電', 'Home', '#8b5cf6', 4],
  ['dating', '娛樂約會', 'Heart', '#ec4899', 5],
  ['travel', '旅遊住宿', 'Plane', '#06b6d4', 6],
  ['medical', '醫療保健', 'Stethoscope', '#ef4444', 7],
  ['other', '其他雜支', 'Tag', '#64748b', 8],
];

const DEFAULT_TEMPLATES = [
  ['tpl_rent', '每月房租', 'housing', 0, 'TWD', 'self', 'equal', '', '每月固定房租', 1],
  ['tpl_utilities', '水電瓦斯費', 'housing', 0, 'TWD', 'self', 'equal', '', '', 2],
  ['tpl_netflix', '串流訂閱費', 'dating', 390, 'TWD', 'self', 'equal', '', '每月訂閱', 3],
  ['tpl_costco', '好市多採買', 'grocery', 0, 'TWD', 'self', 'equal', '', '', 4],
];

const DEFAULT_SETTINGS = [
  ['appTitle', '銓 & 芳 雲端分帳'],
  ['userAName', '銓'],
  ['userBName', '芳'],
  ['userAPaymentInfo', ''],
  ['userBPaymentInfo', ''],
  ['roundingMode', 'one_decimal'],
];

/**
 * 一次性初始化工作表與 Google Drive `Quan&Fang` 收據資料夾
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  ensureSheetWithHeaders_(ss, SHEET_NAMES.EXPENSES, HEADERS.Expenses);
  const tplSheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.TEMPLATES, HEADERS.Templates);
  const catSheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.CATEGORIES, HEADERS.Categories);
  const setSheet = ensureSheetWithHeaders_(ss, SHEET_NAMES.SETTINGS, HEADERS.Settings);

  if (catSheet.getLastRow() <= 1) {
    catSheet.getRange(2, 1, DEFAULT_CATEGORIES.length, HEADERS.Categories.length).setValues(DEFAULT_CATEGORIES);
  }
  if (tplSheet.getLastRow() <= 1) {
    tplSheet.getRange(2, 1, DEFAULT_TEMPLATES.length, HEADERS.Templates.length).setValues(DEFAULT_TEMPLATES);
  }
  if (setSheet.getLastRow() <= 1) {
    setSheet.getRange(2, 1, DEFAULT_SETTINGS.length, HEADERS.Settings.length).setValues(DEFAULT_SETTINGS);
  }

  const folder = getOrCreateReceiptFolder_();
  Logger.log('初始化完成！試算表：' + ss.getUrl());
  Logger.log('收據資料夾 (' + folder.getName() + ')：' + folder.getUrl());
}

function ensureSheetWithHeaders_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e2e8f0');
  }
  return sheet;
}

/**
 * 健康檢查（不暴露任何資料）
 */
function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'Quan&Fang Split API',
    message: 'API 運作中，請由前端網頁透過 Google 帳號登入存取。',
  });
}

/**
 * 主 API 進入點（使用 text/plain POST 避開 CORS Preflight）
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, code: 'BAD_REQUEST', error: '缺少請求內容' });
    }

    const body = JSON.parse(e.postData.contents);
    const action = body.action;
    const idToken = body.idToken;
    const sessionToken = body.sessionToken;
    const payload = body.payload || {};

    const auth = verifyAuth_(idToken, sessionToken);
    if (!auth.ok) {
      return jsonResponse_(auth);
    }

    const issuedSessionToken = auth.issuedSessionToken || '';

    // 唯讀操作不需取得寫入鎖
    if (action === 'bootstrap') {
      const bootData = handleBootstrap_(auth);
      if (issuedSessionToken) {
        bootData.sessionToken = issuedSessionToken;
      }
      return jsonResponse_({ ok: true, data: bootData, sessionToken: issuedSessionToken || undefined });
    }
    if (action === 'getReceiptImage') {
      return jsonResponse_({
        ok: true,
        data: handleGetReceiptImage_(payload.fileId),
        sessionToken: issuedSessionToken || undefined,
      });
    }

    // 寫入操作加鎖避免兩人同時記帳造成競爭條件
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      let data;
      switch (action) {
        case 'addExpense':
          data = handleAddExpense_(payload, auth);
          break;
        case 'updateExpense':
          data = handleUpdateExpense_(payload, auth);
          break;
        case 'deleteExpense':
          data = handleDeleteExpense_(payload.id);
          break;
        case 'settleUp':
          data = handleSettleUp_(payload, auth);
          break;
        case 'deleteSettlement':
          data = handleDeleteSettlement_(payload.id, Boolean(payload.restoreBatch));
          break;
        case 'saveTemplate':
          data = handleSaveTemplate_(payload);
          break;
        case 'deleteTemplate':
          data = handleDeleteTemplate_(payload.id);
          break;
        case 'saveCategory':
          data = handleSaveCategory_(payload);
          break;
        case 'deleteCategory':
          data = handleDeleteCategory_(payload.id);
          break;
        case 'updateSettings':
          data = handleUpdateSettings_(payload);
          break;
        default:
          return jsonResponse_({ ok: false, code: 'UNKNOWN_ACTION', error: '未知的操作：' + action });
      }
      return jsonResponse_({
        ok: true,
        data: data,
        sessionToken: issuedSessionToken || undefined,
      });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    Logger.log('doPost error: ' + err.stack);
    return jsonResponse_({
      ok: false,
      code: 'SERVER_ERROR',
      error: err && err.message ? err.message : '伺服器發生未知錯誤',
    });
  }
}

const SESSION_TTL_DAYS = 30;
const SESSION_RENEW_THRESHOLD_DAYS = 15;
const ALLOWED_RECEIPT_MIMES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const MAX_RECEIPT_BYTES = 3 * 1024 * 1024;

function constantTimeEquals_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function sanitizeSheetText_(val) {
  const str = String(val === undefined || val === null ? '' : val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function assertValidExpenseNumbers_(expense) {
  const fields = ['originalAmount', 'exchangeRate', 'amountTWD', 'shareA', 'shareB'];
  for (let i = 0; i < fields.length; i++) {
    const k = fields[i];
    const v = expense[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
      throw new Error('金額欄位數值不合法：' + k);
    }
  }
  if (expense.amountTWD <= 0) {
    throw new Error('消費金額必須大於 0');
  }
  if (expense.exchangeRate <= 0) {
    throw new Error('匯率必須大於 0');
  }
}

/**
 * 取得或自動生成伺服器端 HMAC 簽章密鑰（僅存在 GAS Script Properties）
 */
function getOrCreateSessionSecret_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('SESSION_SECRET');
  if (!secret) {
    secret = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('SESSION_SECRET', secret);
  }
  return secret;
}

function signSessionPayload_(encodedPayload) {
  const secret = getOrCreateSessionSecret_();
  const sigBytes = Utilities.computeHmacSha256Signature(encodedPayload, secret);
  return Utilities.base64EncodeWebSafe(sigBytes).replace(/=+$/, '');
}

function issueSessionToken_(userInfo) {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + SESSION_TTL_DAYS * 86400;
  const payloadObj = {
    slot: userInfo.userSlot,
    email: userInfo.email,
    name: userInfo.name || '',
    picture: userInfo.picture || '',
    iat: nowSec,
    exp: expSec,
  };
  const encodedPayload = Utilities.base64EncodeWebSafe(
    Utilities.newBlob(JSON.stringify(payloadObj), 'application/json').getBytes()
  ).replace(/=+$/, '');
  const sig = signSessionPayload_(encodedPayload);
  return encodedPayload + '.' + sig;
}

function verifySessionToken_(sessionToken, emailA, emailB) {
  if (!sessionToken || typeof sessionToken !== 'string') return null;
  const parts = sessionToken.split('.');
  if (parts.length !== 2) return null;

  const encodedPayload = parts[0];
  const providedSig = parts[1];
  const expectedSig = signSessionPayload_(encodedPayload);
  if (!constantTimeEquals_(providedSig, expectedSig)) return null;

  try {
    const jsonStr = Utilities.newBlob(Utilities.base64DecodeWebSafe(encodedPayload)).getDataAsString('UTF-8');
    const payload = JSON.parse(jsonStr);
    const nowSec = Math.floor(Date.now() / 1000);

    if (!payload.exp || payload.exp <= nowSec) {
      return null;
    }

    const email = String(payload.email || '').trim().toLowerCase();
    let userSlot = null;
    if (email === emailA) userSlot = 'A';
    else if (email === emailB) userSlot = 'B';
    if (!userSlot) return null;

    const authResult = {
      ok: true,
      userSlot: userSlot,
      email: email,
      name: payload.name || '',
      picture: payload.picture || '',
      exp: payload.exp,
    };

    // 距離到期少於 15 天時自動滑動續期 30 天
    if (payload.exp - nowSec < SESSION_RENEW_THRESHOLD_DAYS * 86400) {
      authResult.issuedSessionToken = issueSessionToken_(authResult);
    }

    return authResult;
  } catch (_err) {
    return null;
  }
}

/**
 * 驗證 Session Token 或 Google ID Token 與雙人白名單
 */
function verifyAuth_(idToken, sessionToken) {
  const props = PropertiesService.getScriptProperties();
  const clientId = (props.getProperty('GOOGLE_CLIENT_ID') || '').trim();
  const emailA = (props.getProperty('USER_A_EMAIL') || '').trim().toLowerCase();
  const emailB = (props.getProperty('USER_B_EMAIL') || '').trim().toLowerCase();

  if (!clientId || !emailA || !emailB) {
    return {
      ok: false,
      code: 'MISSING_CONFIG',
      error: 'GAS 指令碼屬性尚未完成設定（需設定 GOOGLE_CLIENT_ID、USER_A_EMAIL、USER_B_EMAIL）',
    };
  }

  // 1. 優先驗證已記住的 30 天 Session Token（免重複呼叫 Google，速度最快）
  if (sessionToken) {
    const sessionAuth = verifySessionToken_(sessionToken, emailA, emailB);
    if (sessionAuth) {
      return sessionAuth;
    }
    // 若只帶 sessionToken 且已失效，要求重新登入
    if (!idToken) {
      return { ok: false, code: 'TOKEN_EXPIRED', error: '登入已過期，請重新點擊 Google 登入' };
    }
  }

  // 2. 使用 Google ID Token 進行初次登入驗證，通過後簽發 30 天 Session Token
  if (!idToken || typeof idToken !== 'string') {
    return { ok: false, code: 'MISSING_TOKEN', error: '請先登入 Google 帳號' };
  }

  const cache = CacheService.getScriptCache();
  const tokenHash = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken)
  ).slice(0, 40);
  const cacheKey = 'auth_' + tokenHash;
  const cached = cache.get(cacheKey);
  if (cached) {
    const parsed = JSON.parse(cached);
    if (parsed.exp && parsed.exp * 1000 > Date.now() + 15000) {
      parsed.issuedSessionToken = issueSessionToken_(parsed);
      return parsed;
    }
  }

  const res = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );

  if (res.getResponseCode() !== 200) {
    return { ok: false, code: 'TOKEN_EXPIRED', error: '登入憑證已過期或無效，請重新登入' };
  }

  const info = JSON.parse(res.getContentText());
  if (info.aud !== clientId) {
    return { ok: false, code: 'INVALID_AUDIENCE', error: '登入憑證與此應用程式不符' };
  }
  if (String(info.email_verified) !== 'true') {
    return { ok: false, code: 'EMAIL_NOT_VERIFIED', error: 'Google 帳號信箱尚未驗證' };
  }

  const email = String(info.email || '').trim().toLowerCase();
  let userSlot = null;
  if (email === emailA) {
    userSlot = 'A';
  } else if (email === emailB) {
    userSlot = 'B';
  }

  if (!userSlot) {
    return {
      ok: false,
      code: 'UNAUTHORIZED_EMAIL',
      error: '此 Google 帳號（' + email + '）不在本帳本的授權名單內',
    };
  }

  const exp = Number(info.exp || 0);
  const authResult = {
    ok: true,
    userSlot: userSlot,
    email: email,
    name: info.name || '',
    picture: info.picture || '',
    exp: exp,
  };

  const remainingSec = Math.floor((exp * 1000 - Date.now()) / 1000) - 30;
  if (remainingSec > 10) {
    cache.put(cacheKey, JSON.stringify(authResult), Math.min(remainingSec, 300));
  }

  authResult.issuedSessionToken = issueSessionToken_(authResult);
  return authResult;
}

/**
 * 一次取得全部初始資料
 */
function handleBootstrap_(auth) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return {
    currentUser: {
      slot: auth.userSlot,
      email: auth.email,
      name: auth.name,
      picture: auth.picture,
    },
    spreadsheetUrl: ss.getUrl(),
    receiptFolderName: RECEIPT_FOLDER_NAME,
    settings: readSettings_(ss),
    categories: readCategories_(ss),
    templates: readTemplates_(ss),
    expenses: readExpenses_(ss),
  };
}

/**
 * 新增記帳明細
 */
function handleAddExpense_(payload, auth) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
  const now = new Date().toISOString();
  const id = payload.id || generateId_('exp');

  let receiptFileId = '';
  if (payload.receiptImageBase64) {
    receiptFileId = saveReceiptToDrive_(payload.receiptImageBase64, payload.date, payload.title, id);
  }

  const expense = {
    id: id,
    type: 'expense',
    date: String(payload.date || now.slice(0, 10)),
    title: String(payload.title || '').trim(),
    category: String(payload.category || 'other'),
    currency: String(payload.currency || 'TWD'),
    originalAmount: Number(payload.originalAmount || 0),
    exchangeRate: Number(payload.exchangeRate || 1),
    amountTWD: Number(payload.amountTWD || 0),
    payer: payload.payer === 'B' ? 'B' : 'A',
    splitType: String(payload.splitType || 'equal'),
    shareA: Number(payload.shareA || 0),
    shareB: Number(payload.shareB || 0),
    status: 'unsettled',
    settlementBatchId: '',
    note: String(payload.note || ''),
    receiptFileId: receiptFileId,
    createdBy: auth.userSlot,
    createdAt: now,
    updatedAt: now,
  };

  assertValidExpenseNumbers_(expense);
  sheet.appendRow(expenseToRow_(expense));
  return { expense: expense };
}

/**
 * 更新記帳明細
 */
function handleUpdateExpense_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
  const rowIndex = findRowIndexById_(sheet, payload.id);
  if (rowIndex === -1) {
    throw new Error('找不到該筆紀錄');
  }

  const existing = rowToExpense_(sheet.getRange(rowIndex, 1, 1, HEADERS.Expenses.length).getValues()[0]);
  let receiptFileId = existing.receiptFileId;

  if (payload.removeReceipt && receiptFileId) {
    trashDriveFileSafely_(receiptFileId);
    receiptFileId = '';
  }
  if (payload.receiptImageBase64) {
    if (receiptFileId) {
      trashDriveFileSafely_(receiptFileId);
    }
    receiptFileId = saveReceiptToDrive_(
      payload.receiptImageBase64,
      payload.date || existing.date,
      payload.title || existing.title,
      existing.id
    );
  }

  const updated = {
    id: existing.id,
    type: existing.type,
    date: String(payload.date !== undefined ? payload.date : existing.date),
    title: String(payload.title !== undefined ? payload.title : existing.title).trim(),
    category: String(payload.category !== undefined ? payload.category : existing.category),
    currency: String(payload.currency !== undefined ? payload.currency : existing.currency),
    originalAmount: Number(payload.originalAmount !== undefined ? payload.originalAmount : existing.originalAmount),
    exchangeRate: Number(payload.exchangeRate !== undefined ? payload.exchangeRate : existing.exchangeRate),
    amountTWD: Number(payload.amountTWD !== undefined ? payload.amountTWD : existing.amountTWD),
    payer: payload.payer === 'A' || payload.payer === 'B' ? payload.payer : existing.payer,
    splitType: String(payload.splitType !== undefined ? payload.splitType : existing.splitType),
    shareA: Number(payload.shareA !== undefined ? payload.shareA : existing.shareA),
    shareB: Number(payload.shareB !== undefined ? payload.shareB : existing.shareB),
    status: existing.status,
    settlementBatchId: existing.settlementBatchId,
    note: String(payload.note !== undefined ? payload.note : existing.note),
    receiptFileId: receiptFileId,
    createdBy: existing.createdBy,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  assertValidExpenseNumbers_(updated);
  sheet.getRange(rowIndex, 1, 1, HEADERS.Expenses.length).setValues([expenseToRow_(updated)]);
  return { expense: updated };
}

/**
 * 刪除記帳明細（若含收據照片一併移至 Drive 垃圾桶）
 */
function handleDeleteExpense_(id) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
  const rowIndex = findRowIndexById_(sheet, id);
  if (rowIndex === -1) {
    throw new Error('找不到要刪除的紀錄');
  }

  const existing = rowToExpense_(sheet.getRange(rowIndex, 1, 1, HEADERS.Expenses.length).getValues()[0]);
  if (existing.receiptFileId) {
    trashDriveFileSafely_(existing.receiptFileId);
  }
  sheet.deleteRow(rowIndex);
  return { deletedId: id };
}

/**
 * 結清歸零並封存 / 部分還款
 */
function handleSettleUp_(payload, auth) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
  const now = new Date().toISOString();
  const settlementId = generateId_('stl');
  const mode = payload.mode === 'partial' ? 'partial' : 'full';
  const amountTWD = Number(payload.amountTWD || 0);
  const payer = payload.payer === 'B' ? 'B' : 'A';
  const date = String(payload.date || now.slice(0, 10));
  const title = String(payload.title || (mode === 'full' ? '帳務結清歸零' : '部分還款'));
  const note = String(payload.note || '');

  if (amountTWD <= 0) {
    throw new Error('還款金額必須大於 0');
  }

  const settlementRecord = {
    id: settlementId,
    type: 'settlement',
    date: date,
    title: title,
    category: 'settlement',
    currency: 'TWD',
    originalAmount: amountTWD,
    exchangeRate: 1,
    amountTWD: amountTWD,
    payer: payer,
    splitType: 'settlement',
    shareA: payer === 'A' ? amountTWD : 0,
    shareB: payer === 'B' ? amountTWD : 0,
    status: mode === 'full' ? 'settled' : 'unsettled',
    settlementBatchId: mode === 'full' ? settlementId : '',
    note: note,
    receiptFileId: '',
    createdBy: auth.userSlot,
    createdAt: now,
    updatedAt: now,
  };

  if (mode === 'full') {
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const range = sheet.getRange(2, 1, lastRow - 1, HEADERS.Expenses.length);
      const values = range.getValues();
      const statusCol = HEADERS.Expenses.indexOf('status');
      const batchCol = HEADERS.Expenses.indexOf('settlementBatchId');
      const updatedCol = HEADERS.Expenses.indexOf('updatedAt');
      let changed = false;

      for (let i = 0; i < values.length; i++) {
        if (String(values[i][statusCol]) === 'unsettled') {
          values[i][statusCol] = 'settled';
          values[i][batchCol] = settlementId;
          values[i][updatedCol] = now;
          changed = true;
        }
      }
      if (changed) {
        range.setValues(values);
      }
    }
  }

  sheet.appendRow(expenseToRow_(settlementRecord));
  return {
    settlement: settlementRecord,
    expenses: readExpenses_(ss),
  };
}

/**
 * 刪除結清紀錄（可選擇將該批次明細還原為未結）
 */
function handleDeleteSettlement_(id, restoreBatch) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
  const rowIndex = findRowIndexById_(sheet, id);
  if (rowIndex === -1) {
    throw new Error('找不到該筆結清紀錄');
  }

  sheet.deleteRow(rowIndex);

  if (restoreBatch) {
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const range = sheet.getRange(2, 1, lastRow - 1, HEADERS.Expenses.length);
      const values = range.getValues();
      const statusCol = HEADERS.Expenses.indexOf('status');
      const batchCol = HEADERS.Expenses.indexOf('settlementBatchId');
      const updatedCol = HEADERS.Expenses.indexOf('updatedAt');
      const now = new Date().toISOString();
      let changed = false;

      for (let i = 0; i < values.length; i++) {
        if (String(values[i][batchCol]) === id) {
          values[i][statusCol] = 'unsettled';
          values[i][batchCol] = '';
          values[i][updatedCol] = now;
          changed = true;
        }
      }
      if (changed) {
        range.setValues(values);
      }
    }
  }

  return { expenses: readExpenses_(ss) };
}

/**
 * 常用項目範本管理
 */
function handleSaveTemplate_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.TEMPLATES);
  const id = payload.id || generateId_('tpl');
  const rowIndex = findRowIndexById_(sheet, id);
  const tpl = {
    id: id,
    title: String(payload.title || '').trim(),
    category: String(payload.category || 'other'),
    defaultAmount: Number(payload.defaultAmount || 0),
    currency: String(payload.currency || 'TWD'),
    defaultPayer: String(payload.defaultPayer || 'self'),
    splitType: String(payload.splitType || 'equal'),
    customShareA: payload.customShareA !== undefined && payload.customShareA !== '' ? Number(payload.customShareA) : '',
    note: String(payload.note || ''),
    sortOrder: Number(payload.sortOrder || sheet.getLastRow()),
  };

  const row = [
    tpl.id,
    sanitizeSheetText_(tpl.title),
    tpl.category,
    tpl.defaultAmount,
    tpl.currency,
    tpl.defaultPayer,
    tpl.splitType,
    tpl.customShareA,
    sanitizeSheetText_(tpl.note),
    tpl.sortOrder,
  ];

  if (rowIndex === -1) {
    sheet.appendRow(row);
  } else {
    sheet.getRange(rowIndex, 1, 1, HEADERS.Templates.length).setValues([row]);
  }
  return { templates: readTemplates_(ss) };
}

function handleDeleteTemplate_(id) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.TEMPLATES);
  const rowIndex = findRowIndexById_(sheet, id);
  if (rowIndex !== -1) {
    sheet.deleteRow(rowIndex);
  }
  return { templates: readTemplates_(ss) };
}

/**
 * 消費分類管理
 */
function handleSaveCategory_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.CATEGORIES);
  const id = payload.id || generateId_('cat');
  const rowIndex = findRowIndexById_(sheet, id);
  const row = [
    id,
    sanitizeSheetText_(String(payload.name || '').trim()),
    String(payload.icon || 'Tag'),
    String(payload.color || '#64748b'),
    Number(payload.sortOrder || sheet.getLastRow()),
  ];

  if (rowIndex === -1) {
    sheet.appendRow(row);
  } else {
    sheet.getRange(rowIndex, 1, 1, HEADERS.Categories.length).setValues([row]);
  }
  return { categories: readCategories_(ss) };
}

function handleDeleteCategory_(id) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.CATEGORIES);
  const rowIndex = findRowIndexById_(sheet, id);
  if (rowIndex !== -1) {
    sheet.deleteRow(rowIndex);
  }
  return { categories: readCategories_(ss) };
}

/**
 * 更新帳本設定
 */
function handleUpdateSettings_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  const current = readSettings_(ss);
  const next = Object.assign({}, current, {
    appTitle: payload.appTitle !== undefined ? String(payload.appTitle).trim() : current.appTitle,
    userAName: payload.userAName !== undefined ? String(payload.userAName).trim() : current.userAName,
    userBName: payload.userBName !== undefined ? String(payload.userBName).trim() : current.userBName,
    userAPaymentInfo: payload.userAPaymentInfo !== undefined ? String(payload.userAPaymentInfo).trim() : current.userAPaymentInfo,
    userBPaymentInfo: payload.userBPaymentInfo !== undefined ? String(payload.userBPaymentInfo).trim() : current.userBPaymentInfo,
    roundingMode: payload.roundingMode === 'integer' ? 'integer' : 'one_decimal',
  });

  const rows = Object.keys(next).map(function (k) {
    return [k, sanitizeSheetText_(next[k])];
  });

  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).clearContent();
  }
  sheet.getRange(2, 1, rows.length, 2).setValues(rows);
  return { settings: next };
}

/**
 * Google Drive 收據照片私密存取（資料夾名稱：Quan&Fang）
 */
function getOrCreateReceiptFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedFolderId = props.getProperty('RECEIPT_FOLDER_ID');
  let folder = null;

  if (savedFolderId) {
    try {
      const candidate = DriveApp.getFolderById(savedFolderId);
      if (!candidate.isTrashed()) {
        folder = candidate;
      }
    } catch (_e) {
      folder = null;
    }
  }

  if (!folder) {
    const iter = DriveApp.getFoldersByName(RECEIPT_FOLDER_NAME);
    while (iter.hasNext()) {
      const f = iter.next();
      if (!f.isTrashed()) {
        folder = f;
        break;
      }
    }
  }

  if (!folder) {
    folder = DriveApp.createFolder(RECEIPT_FOLDER_NAME);
  }

  props.setProperty('RECEIPT_FOLDER_ID', folder.getId());
  grantFolderAccessToWhitelist_(folder);
  return folder;
}

function grantFolderAccessToWhitelist_(folder) {
  const props = PropertiesService.getScriptProperties();
  const emails = [props.getProperty('USER_A_EMAIL'), props.getProperty('USER_B_EMAIL')].filter(Boolean);
  const ownerEmail = Session.getEffectiveUser().getEmail().toLowerCase();
  const existingViewers = folder.getViewers().map(function (u) {
    return u.getEmail().toLowerCase();
  });

  emails.forEach(function (rawEmail) {
    const email = String(rawEmail).trim().toLowerCase();
    if (email && email !== ownerEmail && existingViewers.indexOf(email) === -1) {
      try {
        folder.addViewer(email);
      } catch (err) {
        Logger.log('無法分享資料夾給 ' + email + ': ' + err.message);
      }
    }
  });
}

function isFileInReceiptFolder_(file) {
  const folderId = getOrCreateReceiptFolder_().getId();
  const parents = file.getParents();
  while (parents.hasNext()) {
    if (parents.next().getId() === folderId) {
      return true;
    }
  }
  return false;
}

function isReceiptRegisteredInExpenses_(ss, fileId) {
  const sheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
  if (!sheet || sheet.getLastRow() <= 1) return false;
  const receiptCol = HEADERS.Expenses.indexOf('receiptFileId') + 1;
  const values = sheet.getRange(2, receiptCol, sheet.getLastRow() - 1, 1).getValues();
  const target = String(fileId);
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]) === target) {
      return true;
    }
  }
  return false;
}

function saveReceiptToDrive_(dataUrl, dateStr, title, expenseId) {
  const folder = getOrCreateReceiptFolder_();
  const match = String(dataUrl).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('收據圖片格式不支援（僅允許 JPEG / PNG / WebP）');
  }
  const mimeType = match[1];
  const base64Data = match[2];
  const ext = ALLOWED_RECEIPT_MIMES[mimeType] || 'jpg';
  const safeTitle = String(title || 'receipt')
    .replace(/[\\/:*?"<>|]/g, '')
    .slice(0, 24);
  const fileName = (dateStr || 'receipt') + '_' + safeTitle + '_' + String(expenseId).slice(-6) + '.' + ext;

  const bytes = Utilities.base64Decode(base64Data);
  if (!bytes || !bytes.length || bytes.length > MAX_RECEIPT_BYTES) {
    throw new Error('收據圖片大小超過 3MB 上限');
  }
  const blob = Utilities.newBlob(bytes, mimeType, fileName);
  const file = folder.createFile(blob);
  return file.getId();
}

function handleGetReceiptImage_(fileId) {
  if (!fileId) {
    throw new Error('缺少收據檔案編號');
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!isReceiptRegisteredInExpenses_(ss, fileId)) {
    throw new Error('無權限存取此收據檔案');
  }
  const file = DriveApp.getFileById(String(fileId));
  if (file.isTrashed() || !isFileInReceiptFolder_(file)) {
    throw new Error('無權限存取此收據檔案');
  }
  const blob = file.getBlob();
  const mimeType = blob.getContentType() || 'image/jpeg';
  const base64 = Utilities.base64Encode(blob.getBytes());
  return {
    fileId: fileId,
    fileName: file.getName(),
    dataUrl: 'data:' + mimeType + ';base64,' + base64,
    driveUrl: file.getUrl(),
  };
}

function trashDriveFileSafely_(fileId) {
  try {
    const file = DriveApp.getFileById(String(fileId));
    if (!isFileInReceiptFolder_(file)) {
      Logger.log('略過非收據資料夾檔案的刪除要求 (' + fileId + ')');
      return;
    }
    file.setTrashed(true);
  } catch (err) {
    Logger.log('刪除收據檔案失敗 (' + fileId + '): ' + err.message);
  }
}

/**
 * 資料讀取與轉換輔助函式
 */
function readExpenses_(ss) {
  const sheet = ss.getSheetByName(SHEET_NAMES.EXPENSES);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.Expenses.length).getValues();
  return rows
    .filter(function (r) {
      return Boolean(r[0]);
    })
    .map(rowToExpense_);
}

function rowToExpense_(r) {
  return {
    id: String(r[0]),
    type: String(r[1] || 'expense'),
    date: formatDateCell_(r[2]),
    title: String(r[3] || ''),
    category: String(r[4] || 'other'),
    currency: String(r[5] || 'TWD'),
    originalAmount: Number(r[6] || 0),
    exchangeRate: Number(r[7] || 1),
    amountTWD: Number(r[8] || 0),
    payer: String(r[9] || 'A'),
    splitType: String(r[10] || 'equal'),
    shareA: Number(r[11] || 0),
    shareB: Number(r[12] || 0),
    status: String(r[13] || 'unsettled'),
    settlementBatchId: String(r[14] || ''),
    note: String(r[15] || ''),
    receiptFileId: String(r[16] || ''),
    createdBy: String(r[17] || 'A'),
    createdAt: formatIsoCell_(r[18]),
    updatedAt: formatIsoCell_(r[19]),
  };
}

function expenseToRow_(e) {
  return [
    e.id,
    e.type,
    e.date,
    sanitizeSheetText_(e.title),
    e.category,
    e.currency,
    e.originalAmount,
    e.exchangeRate,
    e.amountTWD,
    e.payer,
    e.splitType,
    e.shareA,
    e.shareB,
    e.status,
    e.settlementBatchId,
    sanitizeSheetText_(e.note),
    e.receiptFileId,
    e.createdBy,
    e.createdAt,
    e.updatedAt,
  ];
}

function readTemplates_(ss) {
  const sheet = ss.getSheetByName(SHEET_NAMES.TEMPLATES);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.Templates.length).getValues();
  return rows
    .filter(function (r) {
      return Boolean(r[0]);
    })
    .map(function (r) {
      return {
        id: String(r[0]),
        title: String(r[1] || ''),
        category: String(r[2] || 'other'),
        defaultAmount: Number(r[3] || 0),
        currency: String(r[4] || 'TWD'),
        defaultPayer: String(r[5] || 'self'),
        splitType: String(r[6] || 'equal'),
        customShareA: r[7] === '' || r[7] === null ? undefined : Number(r[7]),
        note: String(r[8] || ''),
        sortOrder: Number(r[9] || 0),
      };
    })
    .sort(function (a, b) {
      return a.sortOrder - b.sortOrder;
    });
}

function readCategories_(ss) {
  const sheet = ss.getSheetByName(SHEET_NAMES.CATEGORIES);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.Categories.length).getValues();
  return rows
    .filter(function (r) {
      return Boolean(r[0]);
    })
    .map(function (r) {
      return {
        id: String(r[0]),
        name: String(r[1] || ''),
        icon: String(r[2] || 'Tag'),
        color: String(r[3] || '#64748b'),
        sortOrder: Number(r[4] || 0),
      };
    })
    .sort(function (a, b) {
      return a.sortOrder - b.sortOrder;
    });
}

function readSettings_(ss) {
  const result = {
    appTitle: '銓 & 芳 雲端分帳',
    userAName: '銓',
    userBName: '芳',
    userAPaymentInfo: '',
    userBPaymentInfo: '',
    roundingMode: 'one_decimal',
  };
  const sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  if (!sheet || sheet.getLastRow() <= 1) return result;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  rows.forEach(function (r) {
    const k = String(r[0] || '').trim();
    if (k && Object.prototype.hasOwnProperty.call(result, k)) {
      result[k] = String(r[1] !== undefined && r[1] !== null ? r[1] : '');
    }
  });
  return result;
}

function findRowIndexById_(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      return i + 2;
    }
  }
  return -1;
}

function formatDateCell_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(val || '').slice(0, 10);
}

function formatIsoCell_(val) {
  if (val instanceof Date) {
    return val.toISOString();
  }
  return String(val || '');
}

function generateId_(prefix) {
  return prefix + '_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
