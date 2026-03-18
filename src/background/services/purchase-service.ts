import type {
  OrdersListResult,
  OrdersUpsertFromContentMessage,
  OrdersUpsertResult,
} from '../../shared/messaging/contracts';
import type { PurchaseListQuery } from '../../shared/models/purchase';
import { db } from '../../shared/storage/db';
import {
  buildPurchaseRecord,
  matchesPurchaseQuery,
  sortPurchases,
} from '../../shared/utils/purchase';

function mergeRaw(
  existingRaw: Record<string, unknown> | undefined,
  nextRaw: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!existingRaw && !nextRaw) {
    return undefined;
  }

  return {
    ...(existingRaw ?? {}),
    ...(nextRaw ?? {}),
  };
}

export async function upsertPurchasesFromContent(
  payload: OrdersUpsertFromContentMessage['payload'],
): Promise<OrdersUpsertResult> {
  let inserted = 0;
  let updated = 0;
  const ids = new Set<string>();

  for (const extracted of payload.records) {
    const prepared = await buildPurchaseRecord({
      ...extracted,
      platform: payload.platform,
    });

    const existing = await db.purchases.get(prepared.id);

    await db.purchases.put({
      ...existing,
      ...prepared,
      raw: mergeRaw(existing?.raw, {
        ...prepared.raw,
        sourceUrl: payload.url,
        pageKind: payload.pageKind,
        lastSeenAt: new Date().toISOString(),
      }),
    });

    ids.add(prepared.id);

    if (existing) {
      updated += 1;
    } else {
      inserted += 1;
    }
  }

  return {
    inserted,
    updated,
    ids: Array.from(ids),
  };
}

export async function listPurchases(query: PurchaseListQuery): Promise<OrdersListResult> {
  const allRecords = await db.purchases.toArray();
  const filtered = allRecords.filter((record) => matchesPurchaseQuery(record, query));
  const records = sortPurchases(filtered, query.sortBy);

  return {
    records,
    total: records.length,
  };
}

