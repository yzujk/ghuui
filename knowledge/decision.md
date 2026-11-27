# 待決事項與建議

## 2026-11-27：GitHub 推送所需的本機認證

### 現況

- 本機 Git remote 指向 `https://github.com/yzujk/ghuui.git`，但此工作環境沒有可用的 GitHub 憑證；`gh` CLI 也未安裝。
- commit `f8831cd` 已在本機建立，推送回報無法提示輸入密碼／取得憑證。

### 建議

- 在此電腦完成 Git Credential Manager 或 GitHub CLI 的一次性登入，再執行 `git push origin main`。不要把 Personal Access Token 寫入 repository、命令列紀錄或此檔案。
- 認證就緒後先推送既有提交，再檢查 GitHub Actions Pages 部署結果。
