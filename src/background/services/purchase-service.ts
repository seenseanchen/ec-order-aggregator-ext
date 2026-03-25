import type {
  OrdersListResult,
  OrdersMutationResult,
  OrdersMutationSelector,
  OrdersUpsertFromContentMessage,
  OrdersUpsertResult,
} from '../../shared/messaging/contracts';
import type { PurchaseListQuery } from '../../shared/models/purchase';
import type { PurchaseRecord } from '../../shared/models/purchase';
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

function sanitizeRawForStorage(raw: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!raw) {
    return undefined;
  }

  const nextRaw = { ...raw };
  delete nextRaw.pageOrderIds;

  return Object.keys(nextRaw).length > 0 ? nextRaw : undefined;
}

function collectYahooSnapshotPageOrderIds(
  records: Array<Pick<PurchaseRecord, 'platform' | 'orderId' | 'raw'>>,
): Set<string> {
  const orderIds = new Set<string>();

  for (const record of records) {
    if (record.platform !== 'yahoo') {
      continue;
    }

    const pageOrderIds = record.raw?.pageOrderIds;
    if (Array.isArray(pageOrderIds)) {
      for (const candidate of pageOrderIds) {
        if (typeof candidate === 'string' && candidate.trim()) {
          orderIds.add(candidate.trim());
        }
      }
    }

    if (typeof record.orderId !== 'string' || !record.orderId.trim()) {
      continue;
    }

    orderIds.add(record.orderId.trim());
  }

  return orderIds;
}

export function collectPurchaseIdsForSelector(
  records: PurchaseRecord[],
  selector: OrdersMutationSelector,
): string[] {
  if (selector.all) {
    return records.map((record) => record.id);
  }

  const requestedIds = (selector.ids ?? [])
    .map((id) => id.trim())
    .filter(Boolean);
  if (requestedIds.length === 0) {
    return [];
  }

  const availableIds = new Set(records.map((record) => record.id));
  return Array.from(new Set(requestedIds)).filter((id) => availableIds.has(id));
}

export function collectYahooRecordsToDelete(
  existingRecords: PurchaseRecord[],
  nextRecords: PurchaseRecord[],
): string[] {
  const pageOrderIds = collectYahooSnapshotPageOrderIds(nextRecords);
  if (pageOrderIds.size === 0) {
    return [];
  }

  const nextIds = new Set(nextRecords.map((record) => record.id));

  return existingRecords
    .filter(
      (record) =>
        record.platform === 'yahoo' &&
        typeof record.orderId === 'string' &&
        pageOrderIds.has(record.orderId) &&
        !nextIds.has(record.id),
    )
    .map((record) => record.id);
}

export async function upsertPurchasesFromContent(
  payload: OrdersUpsertFromContentMessage['payload'],
): Promise<OrdersUpsertResult> {
  const preparedRecords = await Promise.all(
    payload.records.map((extracted) =>
      buildPurchaseRecord({
        ...extracted,
        platform: payload.platform,
      }),
    ),
  );

  if (payload.platform === 'yahoo' && payload.pageKind === 'history') {
    const existingYahooRecords = await db.purchases.where('platform').equals('yahoo').toArray();
    const idsToDelete = collectYahooRecordsToDelete(existingYahooRecords, preparedRecords);

    if (idsToDelete.length > 0) {
      await db.purchases.bulkDelete(idsToDelete);
    }
  }

  let inserted = 0;
  let updated = 0;
  const ids = new Set<string>();

  for (const prepared of preparedRecords) {
    const existing = await db.purchases.get(prepared.id);

    await db.purchases.put({
      ...existing,
      ...prepared,
      raw: mergeRaw(existing?.raw, {
        ...sanitizeRawForStorage(prepared.raw),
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

export async function deletePurchases(selector: OrdersMutationSelector): Promise<OrdersMutationResult> {
  const existingRecords = await db.purchases.toArray();
  const ids = collectPurchaseIdsForSelector(existingRecords, selector);

  if (ids.length === 0) {
    return {
      affected: 0,
      ids: [],
    };
  }

  await db.purchases.bulkDelete(ids);

  return {
    affected: ids.length,
    ids,
  };
}

export async function setPurchasesHidden(
  selector: OrdersMutationSelector,
  hidden: boolean,
): Promise<OrdersMutationResult> {
  const existingRecords = await db.purchases.toArray();
  const ids = collectPurchaseIdsForSelector(existingRecords, selector);

  if (ids.length === 0) {
    return {
      affected: 0,
      ids: [],
    };
  }

  const recordMap = new Map(existingRecords.map((record) => [record.id, record]));
  const hiddenAt = hidden ? new Date().toISOString() : undefined;
  const nextRecords: PurchaseRecord[] = [];

  for (const id of ids) {
    const record = recordMap.get(id);
    if (!record) {
      continue;
    }

    nextRecords.push({
      ...record,
      isHidden: hidden ? true : undefined,
      hiddenAt,
    });
  }

  await db.purchases.bulkPut(nextRecords);

  return {
    affected: nextRecords.length,
    ids: nextRecords.map((record) => record.id),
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
