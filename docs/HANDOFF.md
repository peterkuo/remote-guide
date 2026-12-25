# 專案交接（remote-guide · 阿嬤的遙控器）

## 目標與使用情境
- 繁體中文顯示名稱：**阿嬤的遙控器**（英文：`Grandma's Remote Guide`）。
- 解決長輩記不住家中電視、冷氣、機上盒遙控器按鍵的痛點：匯入或拍攝遙控器照片 → 點選／框選 3–6 個常用鍵 → 自動暗化其餘按鍵並加上高對比編號、超大繁中白話標籤與自動避讓指引線 → 一鍵匯出 1080px 高清 PNG 傳進家庭 LINE 群組或直接列印。
- 全裝置可用，偏手機單手匯入／拍照／分享與桌機雙欄快速編輯。

## 使用者已確認的偏好、專案例外及原因
- 使用者明確授權一次完成開發、驗收、Git 本地存檔、GitHub 建倉／Pages 發布、Local 登記與目錄投遞箱入隊，並標記為 `v001 · Beta`。
- 核心避坑決策：徹底捨棄容易因翻拍透視與印表機縮放而對不準的 1:1 實體挖孔紙型，改做手機、LINE 與列印都清晰的大字圖解卡。
- 視覺嚴格遵守 `TASTE.md`：無印良品低彩度暖紙色（`#f5f3ec` / `#fffef9` / `#345747`）、統一線條 SVG 圖示、零廉價 emoji、頁首純文字 `v001 · Beta · by TaiOne`。

## 檔案分工、資料保存、版本與快取機制
- `index.html`：雙欄桌機／單欄手機主介面、`?` 說明對話框與標準 kit 安裝／更新／歷史區塊。
- `style.css`：低彩度樣式、安全區 `--top-gap`、響應式排版、Toast 不擠動、`@media print` 僅列印圖卡。
- `app.js`：遙控器範例繪製（電視／冷氣／機上盒）、EXIF 自動轉正匯入、互動點擊／拖曳框選／移動／縮放、自動避讓指引線排版、1080px PNG 匯出、分享／複製 fallback、列印、30 步 Undo 與雙擊防誤觸清除。
- `locales.js`：18 語系完整詞典（以 `zh-TW` 與 `en` 為完整精修基準）。
- `site.js`：SW 更新守衛（`hasUnsavedWork()` 避免編輯中被重載）與正式站 GoatCounter 統計。
- `version.js`：`const RELEASE = 'v001';`（頁首顯示 `v001 · Beta`）。
- `localStorage` 鍵：`remote-guide.state.v1`（文字標記與 ≤1.2MB 壓縮照片）、`remote-guide.language`。

## 單檔離線版產生與驗收、授權和素材來源
- 離線單檔：`node tools/prepare-preview.mjs` 產生 `offline.html`（不含統計與外部依賴）。
- 圖示：`node tools/icons.mjs` 產生 `icons/app-{180,192,512}.png`（極簡遙控器輪廓＋紅色電源標註點）。
- 授權：MIT License，Copyright © 2026 TaiOne。無任何外部圖片、字型或 CDN。

## 本次更新的通用偏好與範本同步狀態
- 依據 `webapp-kit` 2026-12-25 最新範本、`docs/TASTE.md` v1 與 `publishing.md` 建立，保留 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md`。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- 待發布後補記：Local 登記狀態與 `directory-queue.mjs` 投遞箱狀態。

## 本機預覽、測試、建置及發布指令
- `node tools/icons.mjs`
- `node tools/prepare-preview.mjs`
- `node tools/preview.mjs`
- `node --test tools/verify.mjs`
- `node ..\webapp-kit\tools\stability-lint.mjs remote-guide`

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/remote-guide`（Public）
- 分支 / Pages 來源：`main` 根目錄
- 正式網址：`https://peterkuo.github.io/remote-guide/`

## 如何查核線上版本與本機待發布內容
- 發布後比對 `git rev-parse HEAD` 與 `git ls-remote origin refs/heads/main`，並查核正式網址 HTTP 200、`version.js`、`offline.html` 與畫面 `v001 · Beta`。

## 統計、搜尋驗證及索引狀態
- GoatCounter 端點：`https://taione.goatcounter.com/count?p=/remote-guide/&t=remote-guide&rnd=...`（僅正式站觸發）。
- Google Search Console：尚未設定。

## 已測項目與結果、實機待測項目
- 待驗收後更新。

## 已知限制與下一步
- `.github/workflows/verify.yml` 因目前本機 GitHub CLI token 僅具 `gist`, `read:org`, `repo` 權限（不含 `workflow` scope）無法推送，已自本版 `main` 移除；本機 `node --test tools/verify.mjs`（19/19）與 `stability-lint` 皆已通過，日後授權 `workflow` scope 後可補回。
- Beta 期以 `zh-TW` / `en` 為打磨重心，其餘 16 語系為精簡翻譯，轉正前可再潤飾。
- 大尺寸手機照片因 `localStorage` 限制不跨重整保留原圖（會提示使用者下載 PNG），但標記與文字仍會完整保留。
- 實機待測：iPhone Safari / Android Chrome 相機直拍 EXIF 方向、`navigator.share` 直接傳送 LINE 群組與黑白列印效果。
