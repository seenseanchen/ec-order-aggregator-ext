# EC Order Aggregator 產品說明版

文件版本：`v0.1.2-doc2`
最後更新：`2026-03-20 21:07:22 Asia/Taipei`

## 文件定位

這一版面向產品、PM、設計、合作夥伴與新加入的開發者，重點是快速理解這個 extension 解決什麼問題、現在做到哪裡，以及未來可以往哪裡擴。

## 專案背景

EC Order Aggregator 是一個 Chrome Extension，目標是把使用者散落在不同台灣電商平台的訂單紀錄，收斂成一份可查詢、可持續累積的個人購買清單。

使用者不需要在每個平台分別查詢訂單，而是可以在 extension side panel 內統一查看自己的購買歷史。

目前支援的平台為：

- `PChome`
- `momo`
- `Shopee`
- `Yahoo 購物中心`

## 核心價值

- 降低跨平台查詢訂單的成本。
- 把原本分散在網站頁面裡的資料，轉成統一資料模型。
- 讓後續搜尋、篩選、排序、匯出與分析變得可行。
- 為未來增加更多電商平台或消費分析能力預留空間。

## 目前已完成功能

- 自動辨識訂單完成頁與歷史訂單頁。
- 在支援頁面自動掃描訂單資料。
- 將資料正規化為統一的 `PurchaseRecord` 後寫入本地資料庫。
- Side panel 提供訂單列表、搜尋、排序、狀態篩選與明暗主題切換。
- 提供「重新抓取當前頁」能力，讓使用者可主動重跑擷取流程。
- 已支援退貨或退款狀態的保守判斷與顯示。

## 產品現況判斷

從產品角度來看，這個專案已經不是單次 demo，而是具備 MVP 到 early product 的輪廓。

目前最有價值的地方，不是畫面本身，而是已建立一條可以反覆累積資料的採集與整理流程。

## AI Vibe Coding 與工具脈絡

這個專案目前是典型的 AI 輔助開發型專案，而不是把生成式 AI 直接做進產品裡。

目前可以明確確認的輔助工具如下：

- `Codex` 協作式開發流程。
- repo 內的 `.agents/skills/chrome-extension-mv3` 與 `.agents/skills/taiwan-ecommerce-order-parser`，代表開發時有把架構規則與 parser 規則顯式整理成 AI skill。
- `Notion MCP`，用於把專案內容直接回寫到 Notion 文件。

## 相對困難且已完成的能力

- `PChome` 與 `Shopee` 不只做 DOM 擷取，還能直接攔截網路回應並解析訂單資料。
- `Yahoo` 歷史頁除了讀 DOM，還能吃內嵌 `isoredux-data` JSON，必要時再抓最新 HTML snapshot 做補救。
- 已建立跨平台去重策略，避免重複寫入相同訂單或商品列。
- 已打通 side panel 主動觸發重新抓取的完整閉環。

## 後續建議

- 增加更多平台或更多訂單狀態。
- 補上資料匯出與備份能力。
- 針對 parser 增加更多 fixture-based regression tests。
- 若未來要做 AI 功能，建議放在消費摘要、分類、回購建議，而不是放在核心擷取鏈路。
