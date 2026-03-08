# 離線部署驗收自動化任務

## Round 1 修復（已完成）
- [x] 建立 .gitignore
- [x] package.json: postinstall electron-rebuild + 前端套件移 devDeps
- [x] main.ts: single-instance guard + app.getAppPath() loadFile
- [x] ErrorBoundary.tsx 建立並掛載
- [x] App.tsx: Dashboard→總覽, 報表→固定資產
- [x] SettingsPage.tsx: FAQ emptyText 修正
- [x] ReportPage.tsx: DatePicker 取代 Input
- [x] seeder.ts: DO NOTHING

## Round 2 QA（進行中）
- [ ] 讀取所有未讀 renderer pages
- [ ] 讀取所有未讀 services
- [ ] 讀取 migration SQL
- [ ] 讀取 calculator engine
- [ ] 彙整新問題清單
- [ ] 修復所有問題

## Round 3 QA（待定）
- [ ] 驗收所有修復正確
- [ ] 確認無新問題

## 發布
- [ ] npm run build 驗證
- [ ] npm run dist 建置
- [ ] gh repo create + git push
- [ ] gh release create + upload installer
