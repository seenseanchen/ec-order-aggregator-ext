---
name: chrome-extension-mv3
description: Use this skill when working on this repository's Chrome Extension Manifest V3 architecture, especially manifest design, background service worker behavior, side panel UI, runtime message contracts, Dexie or IndexedDB persistence, storage boundaries, or adapter-based content-script flows for Taiwan e-commerce order extraction. Do not use it for parser heuristics inside site adapters, generic web apps, backend APIs, or standalone scraping scripts without Chrome Extension context.
---

# Chrome Extension MV3

## Overview

Use this skill for extension architecture work in this repository.

The project follows the pipeline defined in `spec/2026-3-18-init.md`:

```text
content script -> background service worker -> IndexedDB (Dexie) -> side panel
```

The stack is:
- Manifest V3
- React + Vite + CRXJS for extension-owned UI
- TypeScript
- Zustand for UI state
- Dexie for persisted business data

Use `$taiwan-ecommerce-order-parser` when the task is primarily about DOM parsing rules, page detection heuristics, dedupe keys, or return and refund mapping.

## Apply this skill when

Use this skill when the work involves:
- `manifest.json`
- background service worker architecture
- side panel, popup, or options page structure
- message contracts between content, background, and UI
- Dexie schema and persistence boundaries
- adapter registration and folder structure
- extension permissions and host permissions

Do not use this skill for:
- generic React website work without Chrome APIs
- backend services
- parser heuristics inside individual commerce adapters
- standalone browser automation without extension architecture

## Start Here

1. Identify which layer owns the change before writing code.
2. Keep site-specific DOM logic in content adapters only.
3. If data crosses a layer, define or update shared types first.
4. Make background writes idempotent because extraction can happen more than once.
5. Prefer minimum permissions and narrow host matching.

## Layer Ownership

- Content scripts own DOM access, page detection, route-change observation, and extraction kickoff.
- Background service worker owns message routing, normalization orchestration, dedupe, persistence, and status updates.
- IndexedDB owns canonical purchase history and queryable indexes.
- Side panel, popup, and options pages own rendering, filters, search, and user-triggered actions.
- `chrome.storage.local` owns lightweight settings only, such as theme, feature flags, and last-sync metadata.
- Shared modules own `PurchaseRecord`, message payload types, enums, hashing helpers, and normalization utilities.

## Architecture Guardrails

1. Never put site selectors or parser heuristics in React components.
2. Never let UI code write platform records directly to Dexie.
3. Keep background message handlers deterministic and safe to replay.
4. Use typed message payloads and stable message names.
5. Treat Dexie as the source of truth; UI state is derived state.
6. Store raw platform data only when it improves debugging or future parser evolution.
7. Keep long-running DOM work in content scripts, not in the service worker.
8. Prefer platform adapters over `if hostname` branches scattered across the codebase.

## Recommended Project Structure

```text
src/
  background/
    index.ts
    messages/
    services/
  content/
    index.ts
    adapters/
      pchome/
      momo/
      shopee/
      yahoo/
  sidepanel/
  popup/
  options/
  shared/
    models/
    messaging/
    storage/
    utils/
```

## Manifest Rules

- Keep `manifest_version` at `3`.
- Request only permissions that are required by implemented features.
- Prefer explicit `host_permissions` for supported marketplaces.
- Keep background entry, side panel entry, and content script matches easy to audit.
- When adding a permission, explain the user-facing reason in code review or task notes.

## Service Worker Rules

- Centralize runtime message dispatch instead of spreading listeners across files.
- Validate inbound payload shape before writing to storage.
- Run dedupe and persistence in the background layer.
- Keep background logic independent from DOM APIs.
- Design handlers so repeated content messages do not duplicate records.

## UI Rules

- UI reads normalized records only.
- Search, sort, and dark mode belong to extension-owned UI state.
- Do not import parser adapters into UI components.
- Keep React components presentation-focused; move orchestration into hooks, stores, or services.

## Storage Rules

- Use Dexie as the main database for purchases.
- Index fields that matter to list rendering and filtering, such as platform, purchase date, status, and amount.
- Keep `chrome.storage.local` for settings, not order history.
- Preserve `orderId` separately even when a different persisted `id` is used.

## Adapter Registration Rules

- Each platform adapter should expose a small consistent surface.
- Adapter selection should be based on URL or host match first, then page classification.
- Cross-platform normalization belongs in shared or background code, not duplicated in every adapter.

## Quality Bar

Before finishing a task under this skill, check:
- Are responsibilities still separated by layer?
- Did we avoid adding unnecessary permissions?
- Is the message flow explicit and typed?
- Can repeated extraction run without duplicate writes?
- Did we keep parser-specific logic inside adapters?

For deeper implementation guidance, read [references/architecture-checklist.md](references/architecture-checklist.md) when touching manifest, messaging, storage, or review checklists.
