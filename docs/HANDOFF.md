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
- `version.js`：`const RELEASE = 'v002';`（頁首顯示 `v002 · Beta`）。
- `localStorage` 鍵：`remote-guide.state.v1`（文字標記與 ≤1.2MB 壓縮照片）、`remote-guide.language`。

## 單檔離線版產生與驗收、授權和素材來源
- 離線單檔：`node tools/prepare-preview.mjs` 產生 `offline.html`（不含統計與外部依賴）。
- 圖示：`node tools/icons.mjs` 產生 `icons/app-{180,192,512}.png`（極簡遙控器輪廓＋紅色電源標註點）。
- 授權：MIT License，Copyright © 2026 TaiOne。無任何外部圖片、字型或 CDN。

## 本次更新的通用偏好與範本同步狀態
- 依據 `webapp-kit` 2026-12-25 最新範本、`docs/TASTE.md` v1 與 `publishing.md` 建立，保留 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md`。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- **Local 測試清單（`webapp-kit/catalog.local`）**：已登記 `"remote-guide": "阿嬤的遙控器"`（`catalog.mjs --add` 成功；本機 4417 清單服務未啟動，故 `--refresh` 回傳 `fetch failed`，待啟動服務後自動刷新）。
- **GitHub 公開目錄（`webApps`）**：已投遞至 `directory-queue.mjs`（`id: 10`，`appKey: remote-guide`，`version: v001`，`sha: 8f28d944a41e2a533dc583dbdc652a894d6290ab`，`status: pending`），待總排程統一 `flush`。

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
- **v002 評審修繕（2026-12-26，依 `docs/REVIEW.md` 完成關鍵 Bug 與 Top 3）**：
  - 修正 `computeCardLayout()` 實拍照片比例拉長變形（3:4、16:9、1:1 等各種比例嚴格等比例縮放，零變形）。
  - 自拍照片工具列補上「轉正 90°」（同步旋轉標記座標）與互動「裁切」（四角拖曳裁切並自動映射既有標記）。
  - Undo 堆疊改為完整保存照片狀態（含大圖畫布複本），切換範例、旋轉、裁切或重新匯入皆可一鍵復原；大圖跨重整未保存時主動以 Toast 提醒重新匯入。
  - 手機端（`≤900px`）解除非標記區捲動鎖死（`touch-action: pan-y`＋僅拖曳／縮放／裁切時攔截 `touchmove`），點選按鍵後於畫布下方就地顯示單行快速編輯列（含常用標籤晶片與移除／完成鈕），並將色球、排序／刪除鍵、晶片與標記點提升至 `44×44px` 拇指熱區。
  - 修正圖卡底部列預設由「假操作順序箭頭 →」改為平行「常用按鍵： ① · ② · ③」（需要時可於樣式微調勾選「加上 → 操作順序箭頭」）；同側指引線依序錯開水平軌道 `midX` 解決黑白省墨模式疊線。
  - 主頁 80/20 減法：`#uploadBtn` 退為一般按鈕突出單一綠色 `#downloadBtn` 焦點、桌機自動隱藏冗餘 `#cameraBtn`、將配色／暗化／底部列收進可折疊「樣式微調」、補上 0 標記匯出防呆提示，並將 Toast 升級為 Top Layer `popover="manual"`（R098）。
  - 18 語系 `locales.js` 同步補齊 14 個新鍵值，並以 `node tools/prepare-preview.mjs` 編版 `v002` 重建 `offline.html`。
  - **v002 驗證結果**：`node --test tools/verify.mjs` **19/19 PASS**、`node ..\webapp-kit\tools\stability-lint.mjs remote-guide` **PASS（0 error, 0 warn）**、`node ..\webapp-kit\tools\stability-smoke.mjs remote-guide` **PASS（5/5 gates）**。
- **v001 靜態與無頭瀏覽器驗收紀錄**：
  - 靜態檢查：`node --test tools/verify.mjs` **19/19 PASS**；`node ..\webapp-kit\tools\stability-lint.mjs remote-guide` **PASS（0 error, 0 warn）**。
- **無頭瀏覽器驗收（Microsoft Edge CDP）**：
  - 桌面 `1280x800`：PASS（`v001 · Beta`、`by TaiOne`、無水平溢位、預設 5 鍵、範例切換、點擊畫布新增按鍵、標題/配色/暗化/步驟列調整、雙擊確認清除、Undo 復原、1080px PNG 匯出、說明對話框、重整還原、損毀 `localStorage` 容錯、`de`/`ar` RTL 無溢位、0 `console.error` / `pageerror` / 失敗請求）。
  - 手機 `390x844`：PASS（無水平溢位、主按鈕 ≥ 44px、`de`/`ar` RTL 無溢位）。
  - 離線單檔 `file://offline.html`：PASS（`v001 · Beta`、無線上專用更新/下載/歷史區塊、互動正常、0 錯誤）。
  - 視覺複查：已實看桌面截圖、手機截圖與乾淨匯出之 `1080px` PNG 圖卡，排版平衡、大字清晰、無遮擋重疊。
- **GitHub Pages 部署狀態**：
  - 建倉：`peterkuo/remote-guide`（Public，英文 About 與 Website 已設定）。
  - 首版提交與推送：`8f28d944a41e2a533dc583dbdc652a894d6290ab`（`main` === `origin/main`）。
  - Pages build：`status: "built"`、`error: null`、Deployment `8839944150` `state: "success"`（`https://peterkuo.github.io/remote-guide/`，`2026-12-25T08:34:35Z`）。
  - **待外網直連補驗**：本機環境連線 `peterkuo.github.io:443` 逾時（包含既存 `https://peterkuo.github.io/webApps/` 亦逾時，`nslookup` 解析為 `202.39.62.156` / `2001:b000:1a0:3505:202:39:62:15d`），故未直接於本機瀏覽器取得 HTTP 200；GitHub API 與 Pages 部署狀態均已確認 `built` / `success`，`version.js` 遠端內容亦已確認為 `const RELEASE = 'v001';`。
- **實機待測項目**：iPhone Safari / Android Chrome 相機直拍 EXIF 方向、`navigator.share` 直接傳送 LINE 群組、黑白省墨實際紙本列印效果。

## 已知限制與下一步
- `.github/workflows/verify.yml` 因目前本機 GitHub CLI token 僅具 `gist`, `read:org`, `repo` 權限（不含 `workflow` scope）無法推送，已自本版 `main` 移除；本機 `node --test tools/verify.mjs`（19/19）與 `stability-lint` 皆已通過，日後授權 `workflow` scope 後可補回。
- Beta 期以 `zh-TW` / `en` 為打磨重心，其餘 16 語系為精簡翻譯，轉正前可再潤飾。
- 大尺寸手機照片因 `localStorage` 限制不跨重整保留原圖（會提示使用者下載 PNG），但標記與文字仍會完整保留。
- 實機待測：iPhone Safari / Android Chrome 相機直拍 EXIF 方向、`navigator.share` 直接傳送 LINE 群組與黑白列印效果。
