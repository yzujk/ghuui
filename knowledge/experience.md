# 開發經驗

記錄能重複運用的實作發現。每一項都標示適用範圍，避免把單一專案的做法誤套到不相干的問題。

## 2026-11-20：Spotify 匯出 ZIP 的本機匯入邊界

### 發現

- Spotify Extended Streaming History 說明列出的欄位中，`ts` 是 UTC 時間、`ms_played` 是播放毫秒；藝人和曲名分別在 `master_metadata_album_artist_name`、`master_metadata_track_name`。
- 匯出 ZIP 會同時包含多個音訊 JSON、影片 JSON 和說明文件。影片檔可能以 `Streaming_History_Video_...json` 命名，不一定放在名為 `Video` 的資料夾；只用路徑片段判斷會把影片混進音樂統計。
- 匯入檢查要用實際 ZIP 檔名分布確認篩選，而非只驗證單一 JSON 範例。音訊資料和影片資料需以完整檔名判斷。
- 原始紀錄含帳號、IP、平台和使用者代理等欄位。統計模型只留下時間、播放毫秒、藝人和曲名；不要把原始紀錄或個人統計放進公開 repository。
- `<input type="file">` 的 `accept` 必須包含使用者實際提供的副檔名；否則即使解析程式支援，檔案也不會出現在選檔清單。

### 已採用做法

- 網頁在瀏覽器本機解讀 ZIP，略過影片及非 JSON 項目，再彙整音訊紀錄。
- 所有月份與年度統計以 UTC 欄位計算，並只保留必要的精簡紀錄。
- `.gitignore` 排除 ZIP 和原始匯出 JSON；Pages workflow 只複製 HTML、CSS 和 JavaScript 前端檔案作為部署 artifact。

### 未來可使用範圍

- 其他同時包含多類 JSON、說明文件與個人資料的匯出 ZIP 匯入器。
- 任何需要在瀏覽器本機處理敏感資料的靜態網站：先明列最小必要欄位、確認副檔名篩選，再用真實壓縮檔檢查資料分類和隱私邊界。
