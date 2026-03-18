# Platform Parser Rules

Use this file when building or reviewing platform adapters for Taiwan marketplaces.

## Common Rules

- Detect page type with multiple signals, not a single selector.
- Prefer stable user-visible text, order labels, and URL patterns over layout classes.
- Extract line-item data when possible.
- Keep raw snippets or status text when the site structure is hard to interpret.
- Re-run detection after SPA navigation or significant DOM mutation.

## PChome

- Support both order success pages and order list pages.
- Prefer confirmation headings, visible order numbers, and checkout result summaries as success signals.
- On history pages, rely on account-order navigation markers and repeated order modules.
- PChome usually exposes relatively structured order metadata, so capture `orderId`, `purchaseDate`, and amount fields early.

## momo

- Support order completion pages and order query pages.
- Favor explicit order-status labels and account-order routes over cosmetic layout classes.
- momo often uses label-value groupings; parse by nearby headings or labels before falling back to generic selectors.
- Keep status text in `raw` when refund wording is present but ambiguous.

## Shopee

- Treat Shopee as an SPA by default.
- Re-run page classification on route changes and after major DOM updates.
- Wait for the order module to stabilize before extracting to avoid partial renders.
- Use semantic labels and route context instead of assuming a full page reload.

## Yahoo

- Expect more DOM drift than the other supported platforms.
- Prefer text anchors such as order headings, section labels, and totals over class names.
- Keep extraction logic defensive: it is better to return fewer high-confidence fields than to fabricate low-confidence values.
- Preserve a small raw snippet when selectors are fragile so future parser fixes are easier.

## Status Mapping Notes

- `returned`: only for explicit completed return or refund outcomes.
- `completed`: default when the purchase exists and no explicit return outcome is shown.
- ambiguous refund-request states should remain `completed` until the data model supports more states.
