# MV3 Architecture Checklist

Use this file when a task changes extension boundaries, permissions, messaging, storage, or review criteria.

## Manifest Checklist

- `permissions` are minimal and justified.
- `host_permissions` cover only supported marketplaces.
- background entry and UI entries are explicit.
- content script matches are limited to target domains.
- newly added capabilities do not imply a better fit for `optional_permissions`.

## Message Contract Checklist

- Every cross-layer message has a stable `type`.
- Payloads are serializable and typed.
- The sender layer is obvious from the message name or schema.
- Background responses are predictable and do not leak DOM details.
- Failure paths return structured errors, not ad hoc strings.

Example shape:

```ts
type UpsertPurchasesMessage = {
  type: 'orders.upsertFromContent'
  payload: {
    source: 'content'
    pageKind: 'success' | 'history'
    records: PurchaseRecord[]
  }
}
```

## Storage Checklist

- Dexie remains the source of truth for business data.
- Indexes match real query patterns from list, search, and filters.
- Settings stay in `chrome.storage.local`.
- Persisted IDs are deterministic.
- `raw` payloads are bounded and purposeful.

## Review Heuristics

- Reject changes that move parser details into UI or background presentation code.
- Reject changes that let content scripts write directly to IndexedDB unless there is a documented architectural exception.
- Prefer shared message and model types over layer-specific copies.
- Prefer small adapters and shared normalization helpers over repeated parsing logic.

## Escalation Rule

If a task needs both extension architecture work and parser heuristics, use this skill together with `$taiwan-ecommerce-order-parser` and keep the responsibilities separate in code.
