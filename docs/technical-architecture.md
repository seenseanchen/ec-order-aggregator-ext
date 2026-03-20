# EC Order Aggregator 技術架構版

文件版本：`v0.1.2-doc2`
最後更新：`2026-03-20 21:07:22 Asia/Taipei`

## 文件定位

這一版面向開發者與維護者，重點是說明目前程式碼中的實際分層、可擴充點，以及為什麼這個架構適合持續增加平台與功能。

## 架構總覽

目前專案主幹是：

- `content script`
- `background service worker`
- `IndexedDB (Dexie)`
- `side panel (React UI)`

對應流程為：

1. content script 根據目前網址挑選對應平台 adapter。
2. adapter 判斷當前頁是否為訂單成功頁或歷史頁。
3. content script 從 DOM 或網路回應擷取原始資料。
4. background service worker 接收 typed runtime message，執行正規化、去重與資料寫入。
5. Dexie 作為 canonical local store。
6. side panel 透過 query 讀取資料並顯示。

## 主要模組對照

- `src/content/index.ts`：content script bootstrap、observer、route change patching、network bridge 接收與同步入口。
- `src/content/adapters/common.ts`：`createHeuristicAdapter(config)` 工廠與通用 heuristic parser。
- `src/content/adapters/pchome.ts`、`src/content/adapters/momo.ts`、`src/content/adapters/shopee.ts`、`src/content/adapters/yahoo.ts`：各平台規則與特殊處理。
- `src/background/messages/router.ts`：runtime message dispatch boundary。
- `src/background/services/purchase-service.ts`：查詢、upsert、刪除或選取相關的資料服務。
- `src/background/services/network-bridge-service.ts`：在頁面主世界攔截 `fetch` / `XMLHttpRequest`。
- `src/background/services/active-tab-refresh-service.ts`：由 side panel 主動觸發當前分頁重抓。
- `src/background/services/page-state-service.ts`：補抓 Yahoo `window.ISO_REDUX_DATA` 這類頁面狀態資料。
- `src/background/services/page-snapshot-service.ts`：在必要時抓取最新 HTML snapshot。
- `src/shared/models/purchase.ts`：`PurchaseRecord`、`ExtractedPurchaseRecord`、query/sort 型別。
- `src/shared/messaging/contracts.ts`：跨層 typed message contract。
- `src/shared/storage/db.ts`：Dexie schema 與 canonical store。
- `src/shared/utils/purchase.ts`：日期正規化、status inference、deterministic id 與排序查詢 utility。
- `src/sidepanel/App.tsx`、`src/sidepanel/store/ui-store.ts`、`src/sidepanel/components/*`：UI 查詢與操作層。

## 分層責任

### 1. Content Layer

內容擷取責任集中在 `src/content`。

這一層負責：

- 平台判斷。
- 頁型判斷。
- DOM 掃描。
- SPA route change 與 mutation observer 觸發。
- 接收 network bridge 傳回的回應資料。
- 將抽出的資料送到 background。

這個切法的好處是所有需要碰網站 DOM 或瀏覽器頁面生命週期的邏輯，都被留在 content layer，沒有滲入 UI 或 storage。

### 2. Background Layer

背景層位於 `src/background`。

這一層負責：

- 接收與路由 runtime messages。
- 安裝網路攔截橋接。
- 觸發 active tab 重新抓取。
- 在必要時透過 `chrome.scripting.executeScript` 取得頁面 HTML snapshot。
- 統一執行 upsert、查詢與變更廣播。

background layer 是整個 extension 的 orchestration boundary，也就是把 parser 輸出轉成可持久化資料的地方。

### 3. Shared Layer

`src/shared` 放的是跨層共用契約：

- `PurchaseRecord` 與查詢型別。
- runtime message contract。
- Dexie schema。
- 去重、排序、日期正規化與 hash utility。

這是目前專案可維護性的關鍵，因為資料模型與 message 不需要分散在各層各自定義。

### 4. Presentation Layer

`src/sidepanel` 是 extension 自有 UI。

這一層只處理：

- 資料呈現。
- 搜尋、排序、篩選。
- 主題切換。
- 手動觸發刷新。
- 批次操作，例如隱藏、取消隱藏與刪除。

它不直接碰網站 DOM，也不直接操作底層儲存，這讓 UI 能保持單純。

## Adapter 架構與配置化設計

目前專案最大的彈性來自 `adapter` 模式。

每個平台都實作同一個 `PlatformAdapter` 介面，核心能力包含：

- `match(url)`
- `isOrderSuccessPage(document, url)`
- `isOrderHistoryPage(document, url)`
- `extract(document, pageKind, url)`
- `networkMatchers?`
- `handleNetworkResponse?`

這個設計讓平台差異被隔離在 adapter 內，而不是散落在整個程式裡。

## Heuristic Adapter Factory

`src/content/adapters/common.ts` 提供 `createHeuristicAdapter(config)` 工廠。

這不是把 selector 硬寫死在每個平台中，而是用配置去描述平台規則，例如：

- `hosts`
- `success.urlHints`
- `success.textSignals`
- `success.containerSelectors`
- `history.urlHints`
- `history.textSignals`
- `history.containerSelectors`
- `orderSelectors`
- `productSelectors`
- `productLinkSelectors`
- `imageSelectors`
- `shopLabels`
- `orderIdLabels`
- `dateLabels`
- `totalLabels`
- `priceLabels`
- `quantityLabels`

這種配置化做法的價值在於：

- 新增平台時，先用 config-based heuristic 就能快速起步。
- 相同的解析規則可以被多個平台重用。
- 真正特殊的平台，只要覆蓋局部能力，不需要重寫整個 adapter 架構。

## 各平台拆解策略

### PChome

- 以 heuristic adapter 為底。
- 另外補 `networkMatchers` 與 `handleNetworkResponse`，直接解析 order detail API。
- 優點是歷史訂單頁更穩定，不完全依賴 DOM。

### momo

- 目前主要走 heuristic DOM 擷取。
- 因為 adapter contract 已固定，未來若補 API 擷取也不需要改整體架構。

### Shopee

- 以 heuristic adapter 為底，但特別處理 SPA 特性。
- 使用 route change patching 與 mutation observer 重新判斷頁型。
- 已支援 network API 訂單列表解析。

### Yahoo

- 採混合策略。
- 先優先解析 `script#isoredux-data` 內嵌狀態。
- 若資料不同步或 live document 過期，再由背景層抓最新 HTML snapshot 或 `window.ISO_REDUX_DATA` 重新解析。
- 這是目前 codebase 中最明顯的多來源容錯 parser 案例。

## 配置化之外的擴充彈性

這個專案不是只有 selector 可配置，連資料進入系統的入口也是可擴充的：

- DOM extraction 是一條入口。
- network response parsing 是第二條入口。
- HTML snapshot fallback 是第三條入口。
- page state capture 是第四條入口。

這幾條入口最後都會收斂到同一組 `ExtractedPurchaseRecord -> PurchaseRecord` 正規化流程。

這代表未來新增功能時，可以先判斷最穩定的資料來源，再掛進既有 pipeline，而不用重做整套儲存或 UI。

## 數據分層與資料模型

專案是有明確數據分層的。

### 擷取層資料

最靠近網站的是 `ExtractedPurchaseRecord`，它允許資料還帶有部分不完整或平台特有欄位。

### 標準化層資料

進入 shared utility 後，會經過：

- whitespace normalization
- purchase date normalization
- status inference
- numeric field normalization
- deterministic id generation

這時才變成正式的 `PurchaseRecord`。

### 儲存層

Dexie `purchases` table 是本地 canonical store，索引包含：

- `id`
- `platform`
- `purchaseDate`
- `totalAmount`
- `status`
- `productName`
- `orderId`

這代表資料模型不是只為顯示服務，而是已經在為查詢、排序與未來分析預留基礎。

### UI 查詢層

side panel 不直接讀原始網站資料，而是透過 `orders.list` 讀 canonical records，再套用搜尋、狀態篩選與排序。

目前 UI 也已有批次操作能力，代表 canonical store 已被視為可持續維護的使用者資料層，而不是一次性暫存結果。

## 去重與可重放設計

這個專案有處理重複掃描這個 extension 很常見的真實問題。

目前設計包含兩層：

- content script 用 sync signature 避免相同批次資料重複送出。
- shared utility 用 `orderId + lineItemKey` 或 fallback `SHA-1` 建立 deterministic record id。

因此即使頁面重複掃描、SPA 重渲染或手動重抓，也能盡量維持 idempotent write。

## Message Contract 與邊界

`src/shared/messaging/contracts.ts` 定義了跨層 message types，例如：

- `orders.upsertFromContent`
- `orders.list`
- `orders.refreshActiveTab`
- `content.installNetworkBridge`
- `content.refreshPageCapture`
- `content.fetchPageHtmlSnapshot`
- `orders.changed`

這種 typed contract 的好處是：

- content、background、UI 不會各說各話。
- 新增功能時，可以先擴 contract，再補 service 與 UI。
- 測試與重構時，邊界更清楚。

## 手動刷新與閉環設計

最新工作樹新增的手動刷新是目前架構成熟度的重要訊號。

流程是：

1. side panel 發送 `orders.refreshActiveTab`。
2. background 找到 active tab，轉送 `content.refreshPageCapture`。
3. content layer 依當前頁型重新抽取資料。
4. 若是 Yahoo history，先嘗試取得 fresh HTML snapshot 或頁面 state。
5. background upsert 完成後，發送 `orders.changed`。
6. side panel 重新載入列表。

這代表目前不只是被動掃描，而是已經有使用者可主動控制的資料同步閉環。

## 測試策略

目前自動化測試覆蓋的重點包括：

- 平台 adapter 基本頁型判斷與 DOM extraction。
- PChome network parser。
- Shopee network parser。
- Yahoo manual refresh 與 snapshot fallback。
- purchase service 的 selector 與刪除策略。
- purchase utility 的去重 id 與排序行為。

這樣的測試分布很合理，因為它優先保護最容易壞的 parser 與資料正規化邏輯。

## 為什麼這個架構有擴充性

從資深開發角度看，這個專案的可擴充性主要來自四件事：

- 平台差異被 adapter 邊界收斂。
- 大量 parser 規則已配置化，而不是散落成條件分支。
- shared model 與 typed contract 讓跨層演進成本降低。
- canonical local store 讓 UI 與資料來源解耦。

如果未來要新增平台、補匯出、增加更多狀態或加上分析能力，基本上都可以沿用現有骨架，而不是推倒重來。

## 建議的下一步

- 為每個平台建立更完整的 fixture sample 與 regression test matrix。
- 若平台數量持續增加，可把 adapter config 與 platform-specific override 再往資料驅動方向抽離。
- 若要支援同步或匯出，可在 canonical store 之上再加 repository 或 export service，而不直接改 UI。
- 若未來要導入 AI 分析能力，建議讀取 `PurchaseRecord` 層，而不是直接掛在 parser 層。
