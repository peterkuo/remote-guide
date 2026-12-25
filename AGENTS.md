# remote-guide（阿嬤的遙控器）專案規則

此為獨立的 GitHub Pages Web App。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案具體例外優先。使用繁體中文（台灣）。

- 每次施工先從 `webapp-kit` 檢查規範更新，再依序讀本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（**必先完整讀完第一層與第二層，絕不擅改真人原話與憲法**）、`docs/RIGHTS.md` 與 Git 工作區。
- 交付內容修改後執行 `node tools/icons.mjs`（有改圖示時）、`node tools/prepare-preview.mjs`、`node --test tools/verify.mjs`，並於發布前完成 `stability-lint` 與無頭瀏覽器桌面/手機煙霧驗收。
- 版號採三位數 `v001` 格式；`version.js` 保持 `const RELEASE = 'v001';` 供 SW 與發布工具解析，Beta 期間於頁首顯示 `v001 · Beta` 並於同列純文字顯示 `by TaiOne`。
- 發布目的地：`peterkuo/remote-guide`，分支 `main`，GitHub Pages `https://peterkuo.github.io/remote-guide/`。

## 本專案特有原則

- **徹底捨棄 1:1 實體挖孔紙型**，專做手機、LINE 與列印皆清晰的「繁中大字圖解教學卡」。
- **100% 本機零上傳**：所有圖片讀取、遮罩暗化與 1080px PNG 匯出均於瀏覽器 `<canvas>` 完成。
- **`offline.html` 與歷史版本隔離限制**：`app.js` 內禁止出現 `href=`、`src=`、`fetch(` 或 `localStorage.clear()`，下載與解碼改用 `setAttribute` 與 `createImageBitmap`；`localStorage` 僅用 `getItem`/`setItem`/`removeItem` 並包在 `try/catch`。
- 範例遙控器以純 `<canvas>` 向量即時繪製，無任何外部圖片或執行期 CDN 依賴。
