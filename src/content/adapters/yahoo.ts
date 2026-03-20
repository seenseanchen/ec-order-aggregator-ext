import type { ExtractedPurchaseRecord, PurchaseStatus } from '../../shared/models/purchase';
import { normalizeWhitespace } from '../../shared/utils/string';
import type { PlatformAdapter } from './types';

type JsonObject = Record<string, unknown>;

type YahooImage =
  | string
  | {
      url?: string;
    };

type YahooOrderLineItem = {
  id?: string | number;
  title?: string;
  quantity?: string | number;
  totalPrice?: string | number;
};

type YahooOrderLine = {
  id?: string | number;
  type?: string;
  status?: string;
  orderLineItems?: YahooOrderLineItem | YahooOrderLineItem[];
  product?: {
    images?: YahooImage[];
  };
};

type YahooOrder = {
  orderGroupId?: string | number;
  createdTs?: string;
  status?: string;
  store?: {
    title?: string;
    name?: string;
  };
  orderLines?: YahooOrderLine[];
};

type YahooDocumentWithState = Document & {
  __EC_ORDER_YAHOO_ISO_REDUX_DATA__?: unknown;
};

const yahooDocumentStateKey = '__EC_ORDER_YAHOO_ISO_REDUX_DATA__';
const returnedStatusPattern =
  /(^|[^a-z])(refunded|returned|refund_completed|return_completed|refundcomplete|returncomplete)([^a-z]|$)/i;
const canceledStatusPattern =
  /(^|[^a-z])(canceled|cancelled|voided|disapproved|cancel_success)([^a-z]|$)/i;
const returnedTextSignals = ['已退貨', '退貨完成', '已退款', '退款完成'];
const canceledTextSignals = ['已取消', '取消訂單', '訂單取消', '取消成功'];

function isRecord(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value !== 'string') {
    return undefined;
  }

  const normalized = normalizeWhitespace(value);
  return normalized || undefined;
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.round(value);
  }

  if (typeof value !== 'string') {
    return undefined;
  }

  const normalized = normalizeWhitespace(value).replace(/[^0-9.-]/g, '');
  if (!normalized) {
    return undefined;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed) : undefined;
}

function absoluteUrl(candidate: string | undefined, baseUrl: URL): string | undefined {
  if (!candidate) {
    return undefined;
  }

  try {
    return new URL(candidate, baseUrl).toString();
  } catch {
    return candidate;
  }
}

function normalizeYahooPurchaseDate(value: string | undefined): string | undefined {
  const normalized = readString(value);
  if (!normalized) {
    return undefined;
  }

  return normalized.replace(/[T ]?([+-]\d{2}:\d{2}|Z)$/i, '').replace('T', ' ');
}

function isYahooOrderListRoute(url: URL): boolean {
  return url.hostname === 'tw.buy.yahoo.com' && url.pathname.toLowerCase() === '/myaccount/orderlist';
}

function getYahooOrders(state: unknown): YahooOrder[] {
  if (!isRecord(state) || !isRecord(state.order)) {
    return [];
  }

  const orderRoot = state.order;
  const orderList = isRecord(orderRoot.orderList)
    ? orderRoot.orderList
    : isRecord(orderRoot.orderlist)
      ? orderRoot.orderlist
      : null;

  if (!orderList || !Array.isArray(orderList.orders)) {
    return [];
  }

  return orderList.orders.filter(isRecord) as YahooOrder[];
}

function getYahooLineItems(line: YahooOrderLine): YahooOrderLineItem[] {
  if (Array.isArray(line.orderLineItems)) {
    return line.orderLineItems.filter(isRecord) as YahooOrderLineItem[];
  }

  if (isRecord(line.orderLineItems)) {
    return [line.orderLineItems as YahooOrderLineItem];
  }

  return [];
}

function collectStatusValues(order: YahooOrder, line: YahooOrderLine): string[] {
  return [readString(line.status), readString(order.status)].filter((value): value is string => Boolean(value));
}

function isCanceledStatus(values: string[]): boolean {
  return values.some((value) => canceledStatusPattern.test(value) || canceledTextSignals.some((signal) => value.includes(signal)));
}

function isReturnedStatus(values: string[]): boolean {
  return values.some((value) => returnedStatusPattern.test(value) || returnedTextSignals.some((signal) => value.includes(signal)));
}

function mapYahooStatus(values: string[]): PurchaseStatus {
  return isReturnedStatus(values) ? 'returned' : 'completed';
}

function extractImageUrl(line: YahooOrderLine, baseUrl: URL): string | undefined {
  const firstImage = Array.isArray(line.product?.images) ? line.product.images[0] : undefined;

  if (typeof firstImage === 'string') {
    return absoluteUrl(readString(firstImage), baseUrl);
  }

  if (isRecord(firstImage)) {
    return absoluteUrl(readString(firstImage.url), baseUrl);
  }

  return undefined;
}

function readAttachedYahooState(document: Document): unknown {
  return (document as YahooDocumentWithState)[yahooDocumentStateKey];
}

export function attachYahooIsoReduxData(document: Document, state: unknown): void {
  const target = document as YahooDocumentWithState;

  if (state === null || state === undefined) {
    delete target[yahooDocumentStateKey];
    return;
  }

  target[yahooDocumentStateKey] = state;
}

export function extractYahooRecordsFromIsoReduxData(state: unknown, url: URL): ExtractedPurchaseRecord[] {
  const orders = getYahooOrders(state);
  const pageOrderIds = orders
    .map((order) => readString(order.orderGroupId))
    .filter((orderId): orderId is string => Boolean(orderId));

  return orders.flatMap((order) => {
    const orderId = readString(order.orderGroupId);
    const purchaseDate = normalizeYahooPurchaseDate(order.createdTs) ?? new Date().toISOString().slice(0, 10);
    const shopName = readString(order.store?.title) ?? readString(order.store?.name);

    return (order.orderLines ?? []).flatMap((line, lineIndex) => {
      const lineType = readString(line.type)?.toUpperCase();
      const statusValues = collectStatusValues(order, line);

      if (lineType === 'GIFT' || isCanceledStatus(statusValues)) {
        return [];
      }

      return getYahooLineItems(line).flatMap((item, itemIndex) => {
        const productName = readString(item.title);
        const totalAmount = readNumber(item.totalPrice);

        if (!productName || totalAmount === undefined) {
          return [];
        }

        const quantityValue = readNumber(item.quantity);
        const quantity = quantityValue && quantityValue > 0 ? quantityValue : 1;
        const price = quantity > 0 ? Math.round(totalAmount / quantity) : totalAmount;
        const lineId = readString(line.id) ?? readString(item.id);
        const lineItemKey = lineId ?? `${orderId ?? 'yahoo'}:${lineIndex + 1}:${itemIndex + 1}`;

        return [
          {
            platform: 'yahoo' as const,
            orderId,
            productName,
            imageUrl: extractImageUrl(line, url),
            price,
            quantity,
            totalAmount,
            purchaseDate,
            shopName,
            status: mapYahooStatus(statusValues),
            raw: {
              source: 'window.ISO_REDUX_DATA',
              statusText: statusValues.join(' | '),
              lineItemKey,
              orderLineId: readString(line.id),
              orderLineItemId: readString(item.id),
              lineType,
              pageOrderIds,
            },
          },
        ];
      });
    });
  });
}

export const yahooAdapter: PlatformAdapter = {
  platform: 'yahoo',
  match(url) {
    try {
      return isYahooOrderListRoute(new URL(url));
    } catch {
      return false;
    }
  },
  isOrderSuccessPage() {
    return false;
  },
  isOrderHistoryPage(_document, url) {
    return isYahooOrderListRoute(url);
  },
  extract(document, pageKind, url) {
    if (pageKind !== 'history') {
      return [];
    }

    return extractYahooRecordsFromIsoReduxData(readAttachedYahooState(document), url);
  },
};
