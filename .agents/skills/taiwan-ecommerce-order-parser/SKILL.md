---
name: taiwan-ecommerce-order-parser
description: Use this skill when implementing or reviewing parser logic for Taiwan e-commerce order pages, especially PChome, momo, Shopee, and Yahoo. It covers order success page detection, order history page detection, DOM extraction rules, normalization into PurchaseRecord, dedupe key rules, and return or refund status mapping. Do not use it for manifest design, extension UI, service worker architecture, or generic Chrome Extension plumbing.
---

# Taiwan E-commerce Order Parser

## Overview

Use this skill for parser work under platform adapters.

Its job is to make extraction logic consistent across:
- PChome
- momo
- Shopee
- Yahoo

The parser should produce stable `PurchaseRecord` data from order success pages and order history pages while minimizing false positives and duplicate writes.

Use `$chrome-extension-mv3` when the task is primarily about manifest, service worker, side panel, or storage architecture.

## Apply this skill when

Use this skill when the work involves:
- adapter `match()` rules
- `isOrderSuccessPage()` or `isOrderHistoryPage()` logic
- extraction selectors and normalization
- page-stability handling for SPA pages
- dedupe seed design
- return and refund status mapping
- platform-specific quirks for PChome, momo, Shopee, or Yahoo

Do not use this skill for:
- extension permissions
- background service worker routing
- React UI structure
- Dexie schema decisions that are unrelated to parser output

## Output Contract

Every extracted record should align with the repository spec:
- `platform` must be one of `pchome`, `momo`, `shopee`, `yahoo`
- `productName` must be human-readable and trimmed
- `price`, `quantity`, and `totalAmount` must be numeric
- `purchaseDate` must be normalized and deterministic
- `status` defaults to `completed` unless the page explicitly indicates a return or refund
- `orderId` should be captured whenever present
- `raw` may contain the minimal source data needed for debugging or future parser upgrades

Prefer one `PurchaseRecord` per purchasable line item. If a site only exposes order-level totals, preserve the available values and keep enough `raw` context to revisit the parser later.

## Page Detection Rules

- `match(url)` should be cheap and based on host or obvious route signals.
- `isOrderSuccessPage()` should require at least two stable signals, such as URL pattern, success heading, confirmation text, or visible order number.
- `isOrderHistoryPage()` should require at least two stable signals, such as account-history route, order list heading, repeated order rows or cards, or history filters and pagination.
- If confidence is low, return `false` rather than guessing.
- For Shopee and other SPA flows, re-check page type on route changes and after DOM stabilization.

## Extraction Rules

1. Prefer semantic anchors over brittle selectors.
2. Prefer text labels, headings, table headers, `data-*` attributes, and stable links over deep `nth-child` chains.
3. Collapse repeated whitespace before comparing or hashing text.
4. Parse currency into integer TWD values when possible.
5. Normalize dates to the most precise value truly available. If only a date is shown, keep a date-only value instead of inventing a time.
6. Keep parser functions deterministic for the same DOM snapshot.
7. Preserve the minimum raw source needed for auditing difficult sites.

## Dedupe Rules

Follow the repository rule order:

1. If `orderId` exists, use it as the primary dedupe seed.
2. Otherwise compute the fallback hash from:

```ts
sha1(
  platform +
  productName +
  totalAmount +
  purchaseDate.slice(0, 10)
)
```

When implementing the fallback:
- trim and collapse whitespace in `productName` before hashing
- keep the original display value in the stored record
- avoid locale-dependent number formatting in the hash input

If persistence needs a globally unique record ID, keep the repository rule above as the semantic dedupe seed and add platform namespacing only at the storage boundary.

## Return and Refund Rules

- Map to `returned` only when the page explicitly indicates the item or order was returned or refunded.
- Treat phrases such as `已退貨`, `退貨完成`, `已退款`, and `退款完成` as strong return signals.
- Do not map shipping delays, unpaid orders, processing states, or cancellation requests in progress to `returned`.
- If the site shows an in-progress refund state but the current data model only supports `completed` or `returned`, keep the record as `completed` and preserve the raw status text for future model expansion.

## Platform Strategy

- PChome: prefer stable account and checkout confirmation markers.
- momo: favor account-order routes and explicit order status labels.
- Shopee: expect SPA navigation, delayed rendering, and route-change re-evaluation.
- Yahoo: expect unstable DOM structure and rely more on semantic text anchors than layout classes.

Read [references/platform-rules.md](references/platform-rules.md) for platform-specific heuristics before implementing a new adapter or changing detection logic.

## Quality Bar

Before finishing parser work, check:
- Could this parser falsely trigger on a non-order page?
- Are selectors resilient to minor DOM rearrangements?
- Does the extracted data preserve enough context for debugging?
- Does repeated extraction generate the same normalized output?
- Are return and refund states mapped conservatively?
