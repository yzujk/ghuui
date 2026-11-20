# 聽了一整年 — Spotify 年度聆聽報告

以年度回顧方式呈現聆聽時間、熱門藝人、歌曲播放次數與每月趨勢的靜態網站原型。

網站可匯入 Spotify Extended Streaming History ZIP 或 JSON，並在瀏覽器中即時計算統計。ZIP 只讀取音訊播放紀錄 JSON，略過影片紀錄與說明文件。示範資料會在匯入後被真實紀錄取代。

## 隱私

- 匯入的 ZIP/JSON 由瀏覽器 File API 在本機讀取與計算，網站沒有上傳端點或伺服器程式。
- Content Security Policy 將網路連線設為禁止；頁面不會呼叫 API，也不載入第三方字型。
- 聆聽紀錄只保留在目前頁面的記憶體中，不寫入 localStorage、sessionStorage 或 cookie。重新整理或關閉頁面後即清除。
- 「複製網頁連結」只複製目前頁面網址，不會包含或分享匯入的紀錄。
- 統計只使用時間、播放毫秒、藝人名稱和歌曲名稱；帳號、IP、裝置及使用者代理欄位不進入報告。
- 匯入後會顯示紀錄筆數及資料涵蓋日期，日期按 Spotify 匯出的 UTC 時間解讀。

## 本機預覽

直接以瀏覽器開啟 `index.html` 即可預覽。

## GitHub Pages 發布

此專案已設定 GitHub Actions workflow：推送到 `main` 分支或手動執行 workflow 時，會將網站部署至 GitHub Pages。建立 GitHub repository 後，請在 repository 的 **Settings → Pages → Build and deployment** 選擇 **GitHub Actions** 作為來源。

## 報告內容

- 年度總聆聽時間、藝人數、歌曲數與聆聽時段摘要
- 每位熱門藝人的聆聽時間及歌曲播放次數
- 重播歌曲排行與每月聆聽趨勢
- 響應式年度回顧頁面
