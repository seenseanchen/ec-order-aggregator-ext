import type { ExtractedPurchaseRecord, PurchaseStatus } from '../../shared/models/purchase';
import { normalizeWhitespace } from '../../shared/utils/string';
import { createHeuristicAdapter } from './common';
import type { PlatformAdapter } from './types';

type JsonObject = Record<string, unknown>;

type YahooImage =
  | string
  | {
      url?: string;
      src?: string;
      imageUrl?: string;
      original?: string;
      large?: string;
      medium?: string;
      small?: string;
    };

type YahooProduct = {
  id?: string | number;
  title?: string;
  url?: string;
  href?: string;
  variantName?: string;
  images?: YahooImage[] | YahooImage;
  image?: YahooImage;
};

type YahooOrderLineItem = {
  title?: string;
  name?: string;
  variantName?: string;
  quantity?: string | number;
  unitPrice?: string | number;
  totalPrice?: string | number;
  product?: YahooProduct;
  productId?: string | number;
  url?: string;
  href?: string;
  images?: YahooImage[] | YahooImage;
};

type YahooRefundDetail = {
  status?: string;
  statusText?: string;
};

type YahooOrderLine = {
  id?: string | number;
  type?: string;
  status?: string;
  statusText?: string;
  quantity?: string | number;
  unitPrice?: string | number;
  totalPrice?: string | number;
  product?: YahooProduct;
  orderLineItems?: YahooOrderLineItem[];
  statusDetail?: {
    statusText?: string;
    refund?: YahooRefundDetail;
  };
};

type YahooOrderGroup = {
  orderGroupId?: string | number;
  createdTs?: string;
  status?: string;
  paymentMethodName?: string;
  shippingMethodNote?: string;
  store?: {
    title?: string;
    name?: string;
  };
  orderLines?: YahooOrderLine[];
};

type YahooEmbeddedParseResult = {
  scriptContent: string | null;
  hasOrderState: boolean;
  orders: YahooOrderGroup[];
};

const yahooEmbeddedCache = new WeakMap<Document, YahooEmbeddedParseResult>();

const returnedStatusPattern =
  /(^|[^a-z])(refunded|returned|refund_completed|return_completed|refundcomplete|returncomplete)([^a-z]|$)/i;
const canceledStatusPattern = /(^|[^a-z])(canceled|cancelled|voided)([^a-z]|$)/i;
const returnedTextSignals = ['已退貨', '退貨完成', '已退款', '退款完成'];
const canceledTextSignals = ['已取消', '取消訂單', '訂單取消'];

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

  const withoutTimezone = normalized.replace(/[T ]?([+-]\d{2}:\d{2}|Z)$/i, '').replace('T', ' ');
  return withoutTimezone || normalized;
}

function isYahooOrderArray(value: unknown): value is YahooOrderGroup[] {
  return Array.isArray(value) && value.some((item) => isRecord(item) && (Array.isArray(item.orderLines) || item.orderGroupId));
}

function getNestedValue(root: unknown, path: string[]): unknown {
  let current = root;

  for (const segment of path) {
    if (!isRecord(current)) {
      return undefined;
    }

    current = current[segment];
  }

  return current;
}

function findYahooOrders(root: unknown): YahooOrderGroup[] {
  if (!root) {
    return [];
  }

  const stack: unknown[] = [root];
  const visited = new Set<unknown>();

  while (stack.length > 0) {
    const current = stack.pop();
    if (!isRecord(current) || visited.has(current)) {
      continue;
    }

    visited.add(current);

    for (const [key, value] of Object.entries(current)) {
      if (key === 'orders' && isYahooOrderArray(value)) {
        return value;
      }

      if (Array.isArray(value)) {
        for (const item of value) {
          if (isRecord(item)) {
            stack.push(item);
          }
        }
        continue;
      }

      if (isRecord(value)) {
        stack.push(value);
      }
    }
  }

  return [];
}

function parseYahooEmbeddedState(document: Document): YahooEmbeddedParseResult {
  const scriptContent = document.querySelector<HTMLScriptElement>('script#isoredux-data')?.textContent?.trim();
  const cached = yahooEmbeddedCache.get(document);
  if (cached && cached.scriptContent === (scriptContent ?? null)) {
    return cached;
  }

  if (!scriptContent) {
    const emptyResult = { scriptContent: null, hasOrderState: false, orders: [] };
    yahooEmbeddedCache.set(document, emptyResult);
    return emptyResult;
  }

  try {
    const parsed = JSON.parse(scriptContent) as unknown;
    const directOrders = getNestedValue(parsed, ['order', 'orderList', 'orders']);
    const hasOrderState = directOrders !== undefined;
    const orders = isYahooOrderArray(directOrders) ? directOrders : findYahooOrders(parsed);
    const result = {
      scriptContent,
      hasOrderState: hasOrderState || orders.length > 0,
      orders,
    };

    yahooEmbeddedCache.set(document, result);
    return result;
  } catch {
    const emptyResult = { scriptContent, hasOrderState: false, orders: [] };
    yahooEmbeddedCache.set(document, emptyResult);
    return emptyResult;
  }
}

function extractImageUrl(candidate: unknown, baseUrl: URL): string | undefined {
  if (typeof candidate === 'string') {
    return absoluteUrl(readString(candidate), baseUrl);
  }

  if (Array.isArray(candidate)) {
    for (const item of candidate) {
      const imageUrl = extractImageUrl(item, baseUrl);
      if (imageUrl) {
        return imageUrl;
      }
    }

    return undefined;
  }

  if (!isRecord(candidate)) {
    return undefined;
  }

  return absoluteUrl(
    readString(candidate.url)
      ?? readString(candidate.src)
      ?? readString(candidate.imageUrl)
      ?? readString(candidate.original)
      ?? readString(candidate.large)
      ?? readString(candidate.medium)
      ?? readString(candidate.small),
    baseUrl,
  );
}

function collectStatusValues(order: YahooOrderGroup, line: YahooOrderLine): string[] {
  return [
    readString(line.status),
    readString(line.statusText),
    readString(line.statusDetail?.statusText),
    readString(line.statusDetail?.refund?.status),
    readString(line.statusDetail?.refund?.statusText),
    readString(order.status),
  ].filter((value): value is string => Boolean(value));
}

function isExplicitReturnedStatus(values: string[]): boolean {
  return values.some((value) => returnedStatusPattern.test(value) || returnedTextSignals.some((signal) => value.includes(signal)));
}

function isCanceledStatus(values: string[]): boolean {
  return values.some((value) => canceledStatusPattern.test(value) || canceledTextSignals.some((signal) => value.includes(signal)));
}

function mapYahooStatus(values: string[]): PurchaseStatus {
  return isExplicitReturnedStatus(values) ? 'returned' : 'completed';
}

function getYahooLineItems(line: YahooOrderLine): YahooOrderLineItem[] {
  if (Array.isArray(line.orderLineItems) && line.orderLineItems.length > 0) {
    return line.orderLineItems;
  }

  return [
    {
      title: line.product?.title,
      variantName: line.product?.variantName,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      totalPrice: line.totalPrice,
      product: line.product,
    },
  ];
}

function getYahooProductUrl(item: YahooOrderLineItem, line: YahooOrderLine, baseUrl: URL): string | undefined {
  return absoluteUrl(
    readString(item.url)
      ?? readString(item.href)
      ?? readString(item.product?.url)
      ?? readString(item.product?.href)
      ?? readString(line.product?.url)
      ?? readString(line.product?.href),
    baseUrl,
  );
}

export function extractYahooRecordsFromEmbeddedState(document: Document, url: URL): ExtractedPurchaseRecord[] {
  const { orders } = parseYahooEmbeddedState(document);

  return orders.flatMap((order) => {
    const orderId = readString(order.orderGroupId);
    const purchaseDate = normalizeYahooPurchaseDate(order.createdTs) ?? new Date().toISOString().slice(0, 10);
    const shopName = readString(order.store?.title) ?? readString(order.store?.name);

    return (order.orderLines ?? []).flatMap((line) => {
      const lineType = readString(line.type)?.toUpperCase();
      const statusValues = collectStatusValues(order, line);

      if (lineType === 'GIFT' || isCanceledStatus(statusValues)) {
        return [];
      }

      return getYahooLineItems(line).flatMap((item, itemIndex) => {
        const productName =
          readString(item.title)
          ?? readString(item.name)
          ?? readString(item.product?.title)
          ?? readString(line.product?.title);
        if (!productName) {
          return [];
        }

        const quantity = readNumber(item.quantity) ?? readNumber(line.quantity) ?? 1;
        const totalAmount = readNumber(item.totalPrice) ?? readNumber(line.totalPrice);
        const price =
          readNumber(item.unitPrice)
          ?? readNumber(line.unitPrice)
          ?? (totalAmount !== undefined && quantity > 0 ? Math.round(totalAmount / quantity) : undefined)
          ?? 0;

        if (totalAmount === undefined && price === 0) {
          return [];
        }

        const lineId = readString(line.id);
        const lineItemKey = lineId ? (itemIndex > 0 ? `${lineId}:${itemIndex + 1}` : lineId) : undefined;
        const imageUrl =
          extractImageUrl(item.product?.images, url)
          ?? extractImageUrl(item.images, url)
          ?? extractImageUrl(item.product?.image, url)
          ?? extractImageUrl(line.product?.images, url)
          ?? extractImageUrl(line.product?.image, url);

        return [
          {
            platform: 'yahoo' as const,
            orderId,
            productName,
            productUrl: getYahooProductUrl(item, line, url),
            imageUrl,
            price,
            quantity,
            totalAmount: totalAmount ?? price * quantity,
            purchaseDate,
            shopName,
            status: mapYahooStatus(statusValues),
            raw: {
              source: 'isoredux-data',
              statusText: statusValues.join(' | '),
              lineItemKey,
              orderLineId: lineId,
              lineType,
              variantName: readString(item.variantName) ?? readString(item.product?.variantName),
              productId: readString(item.productId) ?? readString(item.product?.id) ?? readString(line.product?.id),
              shippingMethodNote: readString(order.shippingMethodNote),
              paymentMethodName: readString(order.paymentMethodName),
            },
          },
        ];
      });
    });
  });
}

function isYahooHistoryRoute(url: URL): boolean {
  const pathname = url.pathname.toLowerCase();
  return pathname.includes('/myaccount/orderlist') || pathname.includes('/member/order-list') || pathname.includes('/member/orderlist');
}

function hasYahooHistoryHeading(document: Document): boolean {
  const combinedText = normalizeWhitespace(`${document.title} ${document.body.textContent ?? ''}`);
  return ['訂單查詢', '購買清單', '歷史訂單', '我的訂單'].some((signal) => combinedText.includes(signal));
}

const heuristicAdapter = createHeuristicAdapter({
  platform: 'yahoo',
  hosts: ['buy.yahoo.com', 'yahoo.com.tw'],
  success: {
    urlHints: ['order', 'checkout', 'cart'],
    textSignals: ['訂單完成', '訂購成功', '感謝您的購買', '訂單編號'],
    containerSelectors: ['section', 'article', 'li', '[class*="order"]', '[class*="item"]'],
    minContainerCount: 1,
  },
  history: {
    urlHints: ['order', 'orderlist', 'purchase', 'member', 'myaccount'],
    textSignals: ['訂單查詢', '購買清單', '歷史訂單', '訂單詳情'],
    containerSelectors: ['section', 'article', 'li', '[class*="order"]', '[class*="list"]'],
    minContainerCount: 2,
  },
  orderSelectors: ['section', 'article', 'li', '[class*="order"]', '[class*="item"]'],
  productSelectors: ['[class*="product"] a', '[class*="item"] a', 'h1', 'h2', 'h3'],
  productLinkSelectors: ['a[href*="tw.buy.yahoo.com"]', 'a[href*="/gdsale/"]', 'a[href*="/product/"]'],
  imageSelectors: ['img'],
});

export const yahooAdapter: PlatformAdapter = {
  ...heuristicAdapter,
  isOrderHistoryPage(document, url) {
    const embedded = parseYahooEmbeddedState(document);

    if (embedded.orders.length > 0) {
      return true;
    }

    if (embedded.hasOrderState && isYahooHistoryRoute(url) && hasYahooHistoryHeading(document)) {
      return true;
    }

    return heuristicAdapter.isOrderHistoryPage(document, url);
  },
  extract(document, pageKind, url) {
    if (pageKind === 'history') {
      const embeddedRecords = extractYahooRecordsFromEmbeddedState(document, url);
      if (embeddedRecords.length > 0) {
        return embeddedRecords;
      }
    }

    return heuristicAdapter.extract(document, pageKind, url);
  },
};
