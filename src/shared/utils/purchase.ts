import type {
  ExtractedPurchaseRecord,
  PurchaseListQuery,
  PurchasePlatform,
  PurchaseRecord,
  PurchaseSort,
  PurchaseStatus,
} from '../models/purchase';
import { sha1Hex } from './hash';
import { normalizeWhitespace } from './string';
import { sanitizePlatformUrl } from './url';

const returnedSignals = ['已退貨', '退貨完成', '已退款', '退款完成'];

function clampNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : fallback;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function normalizePurchaseDate(value: string): string {
  const normalized = normalizeWhitespace(value);
  const match = normalized.match(
    /^(\d{2,4})[/. -](\d{1,2})[/. -](\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  );

  if (match) {
    let year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = match[4] ? Number(match[4]) : undefined;
    const minute = match[5] ? Number(match[5]) : undefined;
    const second = match[6] ? Number(match[6]) : undefined;

    if (year < 1911 && match[1].length <= 3) {
      year += 1911;
    }

    if (hour === undefined || minute === undefined) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }

    return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}:${pad2(second ?? 0)}`;
  }

  const timestamp = Date.parse(normalized);
  if (Number.isNaN(timestamp)) {
    return normalized;
  }

  return new Date(timestamp).toISOString();
}

function normalizeDateForHash(value: string): string {
  return normalizePurchaseDate(value).slice(0, 10);
}

function normalizeQueryDate(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  return normalizeDateForHash(value);
}

function inferStatus(record: ExtractedPurchaseRecord): PurchaseStatus {
  if (record.status === 'returned') {
    return 'returned';
  }

  const rawStatusText =
    typeof record.raw?.statusText === 'string'
      ? record.raw.statusText
      : typeof record.raw?.status === 'string'
        ? record.raw.status
        : '';

  return returnedSignals.some((signal) => rawStatusText.includes(signal)) ? 'returned' : 'completed';
}

function getLineItemKey(record: ExtractedPurchaseRecord): string | undefined {
  const rawValue = record.raw?.lineItemKey;
  if (typeof rawValue !== 'string') {
    return undefined;
  }

  const normalized = normalizeWhitespace(rawValue);
  return normalized || undefined;
}

export async function buildPurchaseId(record: ExtractedPurchaseRecord): Promise<string> {
  const normalizedProductName = normalizeWhitespace(record.productName);
  const normalizedDate = normalizeDateForHash(record.purchaseDate);

  if (record.orderId) {
    const normalizedOrderId = normalizeWhitespace(record.orderId);
    const lineItemKey = getLineItemKey(record);

    return lineItemKey
      ? `${record.platform}:${normalizedOrderId}:${lineItemKey.toLowerCase()}`
      : `${record.platform}:${normalizedOrderId}`;
  }

  const hashSeed = `${record.platform}${normalizedProductName}${record.totalAmount}${normalizedDate}`;
  const hash = await sha1Hex(hashSeed);
  return `${record.platform}:${hash}`;
}

export async function buildPurchaseRecord(record: ExtractedPurchaseRecord): Promise<PurchaseRecord> {
  const productName = normalizeWhitespace(record.productName);
  const quantity = clampNumber(record.quantity, 1);
  const price = clampNumber(record.price, 0);
  const totalAmount = clampNumber(record.totalAmount, price * quantity);
  const purchaseDate = normalizePurchaseDate(record.purchaseDate);
  const productUrl = sanitizePlatformUrl(record.platform, record.productUrl);
  const imageUrl = sanitizePlatformUrl(record.platform, record.imageUrl);
  const nextRecord: ExtractedPurchaseRecord = {
    ...record,
    productName,
    productUrl,
    imageUrl,
    quantity,
    price,
    totalAmount,
    purchaseDate,
    status: inferStatus(record),
  };

  return {
    ...nextRecord,
    id: record.id ?? (await buildPurchaseId(nextRecord)),
  };
}

export function matchesPurchaseQuery(record: PurchaseRecord, query: PurchaseListQuery): boolean {
  const normalizedSearch = normalizeWhitespace(query.search ?? '').toLowerCase();
  const status = query.status ?? 'all';
  const visibility = query.visibility ?? 'visible';
  const platforms = (query.platforms ?? []).filter(Boolean) as PurchasePlatform[];
  const recordDate = normalizeDateForHash(record.purchaseDate);
  const dateFrom = normalizeQueryDate(query.dateFrom);
  const dateTo = normalizeQueryDate(query.dateTo);

  if (status !== 'all' && record.status !== status) {
    return false;
  }

  if (visibility === 'visible' && record.isHidden) {
    return false;
  }

  if (visibility === 'hidden' && !record.isHidden) {
    return false;
  }

  if (platforms.length > 0 && !platforms.includes(record.platform)) {
    return false;
  }

  if (dateFrom && recordDate < dateFrom) {
    return false;
  }

  if (dateTo && recordDate > dateTo) {
    return false;
  }

  if (!normalizedSearch) {
    return true;
  }

  const haystack = [
    record.productName,
    record.orderId,
    record.shopName,
    record.platform,
    record.purchaseDate,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return haystack.includes(normalizedSearch);
}

export function sortPurchases(records: PurchaseRecord[], sortBy: PurchaseSort = 'purchaseDateDesc'): PurchaseRecord[] {
  const next = [...records];

  next.sort((left, right) => {
    switch (sortBy) {
      case 'purchaseDateAsc':
        return left.purchaseDate.localeCompare(right.purchaseDate);
      case 'purchaseDateDesc':
        return right.purchaseDate.localeCompare(left.purchaseDate);
      case 'totalAmountAsc':
        return left.totalAmount - right.totalAmount;
      case 'totalAmountDesc':
        return right.totalAmount - left.totalAmount;
      default:
        return 0;
    }
  });

  return next;
}
