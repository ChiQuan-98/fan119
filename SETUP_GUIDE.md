# 銓 & 芳 雲端分帳 — 完整上線設定指南

本指南將帶你一步一步完成所有免費雲端設定，大約只需 **10–15 分鐘**，設定完成後以後完全免維護！

---

## 步驟 1：建立 Google Cloud OAuth Client ID（讓兩人可用 Google 帳號登入）

1. 前往 [Google Cloud Console](https://console.cloud.google.com/) 並登入你的 Google 帳號。
2. 點選左上角專案選單 → **新增專案**（例如命名為 `QuanAndFang-Split`）→ 建立並切換到該專案。
3. 在左側選單找到 **API 和服務 → OAuth 同意畫面（或 Google Auth Platform → 對象/品牌）**：
   - 使用者類型選擇 **外部（External）**。
   - 填寫應用程式名稱（如 `銓 & 芳 雲端分帳`）與你的聯絡 Email，其餘留空即可儲存。
   - 若處於「測試」發布狀態，請在 **測試使用者（Test users）** 加入**你們兩人的 Gmail**（這點很重要！）。
4. 在左側選單前往 **憑證（Credentials）→ 建立憑證 → OAuth 用戶端 ID**：
   - 應用程式類型：選擇 **網頁應用程式（Web application）**。
   - 名稱：`GitHub Pages Frontend`。
   - **已授權的 JavaScript 來源（Authorized JavaScript origins）** 加入：
     - `https://<你的GitHub帳號>.github.io`（例如 `https://chiquan-98.github.io`，**注意不要加結尾斜線或子路徑**）
     - 若想在本機測試登入，可多加一行 `http://localhost:5173`
   - 按「建立」，複製跳出來的 **用戶端 ID（`xxxx.apps.googleusercontent.com`）** 備用。

---

## 步驟 2：建立 Google 試算表與部署 Google Apps Script 後端

1. 打開 [Google 試算表](https://sheets.new) 建立一份空白試算表，命名為 `銓 & 芳 雲端分帳資料庫`。
2. 點選上方選單 **擴充功能 → Apps Script**。
3. 刪除編輯器中原本的 `myFunction`，將本專案中 `gas/Code.gs` 的**全部內容**複製貼上，按 `Ctrl + S` 儲存。
4. 點選左側齒輪圖示 **專案設定**，拉到最下方 **指令碼屬性（Script Properties）**，點「新增指令碼屬性」，加入以下 3 筆：
   - `GOOGLE_CLIENT_ID`：填入步驟 1 取得的用戶端 ID
   - `USER_A_EMAIL`：使用者 A（例如 銓）的 Gmail
   - `USER_B_EMAIL`：使用者 B（例如 芳）的 Gmail
5. 回到左側 **編輯器**，在上方函式下拉選單選擇 **`setupSheets`**，按 **執行**：
   - 首次會跳出授權提示：點選「審查權限 → 選擇你的 Google 帳號 → 進階 → 前往『未命名專案』(不安全) → 允許」。
   - 執行完成後，試算表會自動建立 `Expenses`、`Templates`、`Categories`、`Settings` 四個分頁，你的 Google Drive 也會自動建立名為 **`Quan&Fang`** 的專屬資料夾來存放收據照片（並自動分享給另一半的 Gmail）。
6. 點選右上角 **部署 → 新增部署作業**：
   - 左側齒輪選取類型：**網頁應用程式（Web app）**
   - 執行身分：**我（你的帳號）**
   - 誰可以存取：**所有人**（不用擔心，每一筆請求都會在程式碼中強制驗證 Google 登入憑證與你們兩人的 Email 白名單！）
   - 按 **部署**，複製產生的 **網頁應用程式網址**（結尾是 `/exec`）備用。

> 💡 若日後有修改 `Code.gs`，請點「部署 → 管理部署作業 → 編輯（鉛筆圖示）→ 版本選『新版本』→ 部署」，網址不會改變。

---

## 步驟 3：推送至 GitHub 並啟用 GitHub Pages 自動部署

1. 在 GitHub 建立一個新的儲存庫（例如 `quan-fang-split`，公開或私人皆可；免費方案建議公開，因為不含任何帳目資料或密碼，帳目全在你的 Google 試算表裡）。
2. 將 `D:\Quan&Fang` 內的所有檔案推送（或使用 GitHub Desktop 上傳）到這個儲存庫的 `main` 分支。
3. 進入該 GitHub 儲存庫的 **Settings → Secrets and variables → Actions**：
   - 切換到 **Variables** 分頁，點「New repository variable」新增兩個變數：
     - `VITE_GAS_API_URL`：步驟 2 複製的 GAS `/exec` 網址
     - `VITE_GOOGLE_CLIENT_ID`：步驟 1 複製的 OAuth 用戶端 ID
4. 進入 **Settings → Pages**：
   - 在 **Build and deployment → Source** 選擇 **GitHub Actions**。
5. 回到 **Actions** 分頁，點選 `Deploy to GitHub Pages` → 按 **Run workflow**（或之後每次 push 程式碼都會自動部署）。
6. 約 1 分鐘後部署完成，你的專屬網址就是：
   `https://<你的GitHub帳號>.github.io/<儲存庫名稱>/`

---

## 步驟 4：加入手機主畫面（像原生 App 一樣使用）

- **iPhone (Safari)**：開啟網址 → 點下方「分享」圖示 → 選擇「加入主畫面」。
- **Android (Chrome)**：開啟網址 → 點右上角選單 `⋮` → 選擇「安裝應用程式」或「加到主畫面」。

---

## 本機開發預覽（選填）

```bash
# 安裝依賴
npm install

# 啟動本機開發伺服器（未設定 .env 時可一鍵體驗 Demo 預覽模式）
npm run dev

# 執行自動化單元測試
npm test

# 正式建置
npm run build
```
