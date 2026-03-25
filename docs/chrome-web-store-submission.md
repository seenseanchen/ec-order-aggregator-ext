# EC Order Aggregator Chrome Web Store 上架指南

文件版本：`v0.1.0-store`
最後更新：`2026-03-25 Asia/Taipei`

這份文件整理目前專案送上 Chrome Web Store 前需要準備的技術項目、商店素材與表單內容。

## 目前狀態

- extension 可正常 production build。
- `dist/` 產物可用於 Chrome Web Store 上傳。
- 資料目前只寫入 extension 本機資料庫與本機設定。
- `manifest.icons` 已配置，來源檔為 `assets/icon-source.png`，輸出檔位於 `public/icons/`。

## 上架前必做

1. 準備 Chrome Web Store 視覺素材。
2. 準備可公開存取的隱私權政策網址。
3. 確認開發者帳號已完成註冊與 2-Step Verification。
4. 重新 build 並打出送審 zip。

## 建議素材清單

- Store icon：`128x128`
- Screenshot：至少 `1` 張，尺寸 `1280x800`
- Small promo tile：`440x280`
- Marquee promo tile：`1400x560`，可選

## 打包流程

專案已提供打包腳本：

```bash
npm run package:store
```

執行後會：

1. 先跑 `vite build`
2. 將 `dist/` 內的內容壓成 zip
3. 輸出到 `artifacts/ec-order-aggregator-<version>.zip`

注意：

- 上傳的是 `dist/` 裡的內容，不是整個 repo。
- zip 根目錄必須直接包含 `manifest.json`。
- 補 icon 後，務必先重新跑一次打包。

## 送審前檢查

### Manifest

- `name`、`version`、`description` 正確。
- `icons` 已補齊，位於 `public/icons/`。
- 權限僅保留目前功能真的有用到的項目。
- `host_permissions` 僅包含支援平台。

### 程式行為

- 僅在支援的電商網站啟用。
- 僅在訂單相關頁面或必要的訂單路由啟用擷取橋接。
- 僅將擷取到的必要訂單資料保存於 extension 本機資料庫。
- 不將訂單資料傳送到開發者自有伺服器或第三方分析服務。
- Side Panel 可能載入支援平台或其圖片 CDN 的商品圖片縮圖。
- Side Panel 可正常顯示、搜尋、篩選與手動重抓。

### 商店頁

- 詳細描述與實際功能一致。
- 圖示、截圖與 promo tile 已上傳。
- 已填寫隱私權政策網址。
- 已填寫 Privacy tab，且內容與實際行為一致。

## Store Listing 建議文案

### 標題

`EC Order Aggregator`

### 短描述

`整合台灣電商訂單紀錄，於 Side Panel 統一檢視。`

### 詳細描述

`EC Order Aggregator 會在支援的台灣電商訂單頁面擷取你的訂單資料，並整理成可搜尋、可篩選、可持續累積的個人購買清單。`

`目前支援 PChome、momo、Shopee 與 Yahoo 購物中心。當你瀏覽訂單完成頁或歷史訂單頁時，extension 會嘗試辨識頁面內容，將商品名稱、金額、訂單編號、購買日期、平台與狀態整理成統一格式，方便你之後在 Chrome Side Panel 內集中查看。`

`所有資料都保存在你的瀏覽器本機，不需要建立帳號，也不需要把訂單資料上傳到外部服務。你可以在 Side Panel 中搜尋、排序、依平台或狀態篩選，並手動重新抓取當前頁面。`

`這個 extension 適合想把多個台灣購物平台訂單集中管理的使用者，也為後續匯出、分析與更多平台支援保留擴充空間。`

## Privacy Tab 建議填法

以下內容需以 Developer Dashboard 當下實際欄位為準，再逐項核對。

### Single purpose

`在支援的台灣電商訂單頁面擷取使用者自己的訂單資料，並在 Chrome Side Panel 中集中顯示與管理。`

### 使用或處理的資料

依目前程式碼與資料模型，extension 可能處理下列資料：

- 訂單編號
- 商品名稱
- 商品圖片或商品連結
- 單價、數量、總金額
- 購買日期
- 平台名稱與商店名稱
- 訂單狀態
### 資料用途

- 從支援平台頁面讀取訂單資料
- 將資料正規化為統一格式
- 顯示在 extension side panel
- 支援搜尋、排序、篩選、隱藏與刪除

### 資料保存位置

- 訂單資料：extension 本機 IndexedDB
- 輕量設定：`chrome.storage.local`

### 資料分享與傳輸

- 不會將訂單資料傳送到開發者自有伺服器
- 不會出售使用者資料
- 不會將資料用於廣告或追蹤
- 可能會因 Side Panel 顯示商品縮圖而向支援平台或其圖片 CDN 請求商品圖片

## 推薦提交流程

1. 執行 `npm test`
2. 執行 `npm run typecheck`
3. 執行 `npm run package:store`
4. 到 Chrome Developer Dashboard 建立新 item
5. 上傳 `artifacts/` 內的 zip
6. 完成 Store Listing、Privacy、Distribution
7. 送審

## 待補項

- 公開可訪問的隱私權政策網址
- 商店截圖與 promo tile
- 對外聯絡信箱或支援頁網址
