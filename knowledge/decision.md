# 待決事項與建議

## 2026-11-27：GitHub 推送所需的本機認證

### 現況

- 本機 Git remote 指向 `https://github.com/yzujk/ghuui.git`，但此工作環境沒有可用的 GitHub 憑證；`gh` CLI 也未安裝。
- commit `f8831cd` 已在本機建立，推送回報無法提示輸入密碼／取得憑證。

### 建議

- 在此電腦完成 Git Credential Manager 或 GitHub CLI 的一次性登入，再執行 `git push origin main`。不要把 Personal Access Token 寫入 repository、命令列紀錄或此檔案。
- 認證就緒後先推送既有提交，再檢查 GitHub Actions Pages 部署結果。

## 2026-11-27：其他音樂資料格式的支援方式

### 現況

- 使用者回報無法上傳統計資料，並指出目前使用的是「其他格式」，但尚未提供來源或欄位。
- 網站是靜態前端，只在瀏覽器本機處理 Spotify Extended Streaming History ZIP/JSON；沒有伺服器上傳端點。
- 合成資料檢查確認 ZIP/JSON 匯入成功，影片項目略過；CSV/其他副檔名、壞 JSON 和不支援的 ZIP 解壓環境會顯示具體錯誤。

### 建議

- 維持本機處理，不新增雲端上傳或保存個人聆聽紀錄；取得檔案來源及欄位後再新增相對應的本機解析器。
- 使用者無須分享私人播放紀錄內容；格式名稱、副檔名和欄位標題即可用來評估相容性。
