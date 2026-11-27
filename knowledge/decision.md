# 決策紀錄

## 2026-11-27：GitHub 推送認證（已解決）

### 結果

- Git Credential Manager 的裝置登入成功，未將密碼或 Personal Access Token 寫入專案。
- 六個本機提交已推送至 `yzujk/ghuui` 的 `main` 分支。
- GitHub Pages workflow 對提交 `72d23d25703603724985a7c79274ec4ff9b1e179` 執行成功，正式網站已部署。

### 未來可使用範圍

- 在沒有 GitHub CLI 的 Windows 環境，以 Git Credential Manager 裝置登入提供 HTTPS Git 認證；登入完成後再推送並核對 Actions 部署結果。
