# EC Order Aggregator 文件中心

文件版本：`v0.1.2-doc2`
最後更新：`2026-03-20 21:07:22 Asia/Taipei`

這份 `docs/` 目錄是 Notion 文件的 repository 同步版本，方便跟著程式碼一起版本控管、review 與維護。

對應 Notion 頁面：

- 文件中心：[EC Order Aggregator 文件中心](https://www.notion.so/329beb7e8b318094903ac8000c38503d)
- 產品說明版：[EC Order Aggregator｜產品說明版](https://www.notion.so/329beb7e8b318184a326fc823b4db8ce)
- 技術架構版：[EC Order Aggregator｜技術架構版](https://www.notion.so/329beb7e8b31810dbf06c86e858e97f9)

閱讀入口：

- [產品說明版](./product-overview.md)
- [技術架構版](./technical-architecture.md)
- [Chrome Web Store 上架指南](./chrome-web-store-submission.md)
- [隱私權政策草稿](./privacy-policy.md)

文件說明：

- `product-overview.md`：面向產品、PM、設計、合作夥伴與新加入成員，說明專案背景、價值、目前能力與 AI 協作脈絡。
- `technical-architecture.md`：面向開發者與維護者，說明目前代碼中的實際分層、adapter 設計、配置化 parser、資料模型與可擴充方式。
- `chrome-web-store-submission.md`：面向準備上架的開發者，整理送審前檢查、打包方式、素材需求與 Privacy tab 建議填法。
- `privacy-policy.md`：可部署到公開網址的隱私權政策草稿，內容對應目前 extension 的本機資料處理方式。

本地驗證結果：

- `npm test`：15 tests passed
- `npm run typecheck`：passed
- `npm run package:store`：可產出 Chrome Web Store 上傳用 zip
