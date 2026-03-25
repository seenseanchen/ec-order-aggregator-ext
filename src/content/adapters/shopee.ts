import type { ExtractedPurchaseRecord, PurchaseStatus } from '../../shared/models/purchase';
import { normalizeWhitespace } from '../../shared/utils/string';
import { createHeuristicAdapter } from './common';
import type { NetworkCapturePayload, NetworkCaptureResult, PlatformAdapter } from './types';

type ShopeeTextToken = {
  text?: string;
  tl?: boolean;
};

type ShopeeOrderItem = {
  item_id?: number;
  model_id?: number;
  shop_id?: number;
  name?: string;
  model_name?: string;
  image?: string;
  amount?: number;
  status?: number;
  item_price?: number;
  order_price?: number;
  price_before_discount?: number;
  snapshot_id?: number;
};

type ShopeeOrderListResponse = {
  error?: number;
  error_msg?: string;
  new_data?: {
    order_or_checkout_data?: Array<{
      order_list_detail?: {
        status?: {
          status_label?: ShopeeTextToken;
          header_text?: ShopeeTextToken;
          list_view_status_label?: ShopeeTextToken;
        };
        shipping?: {
          tracking_info?: {
            ctime?: number;
            description?: string;
          };
        };
        info_card?: {
          order_id?: number;
          product_count?: number;
          subtotal?: number;
          final_total?: number;
          order_list_cards?: Array<{
            order_id?: number;
            shop_info?: {
              shop_id?: number;
              shop_name?: string;
              username?: string;
            };
            product_info?: {
              total_num_items?: number;
              item_groups?: Array<{
                items?: ShopeeOrderItem[];
                num_items?: number;
              }>;
            };
          }>;
        };
        list_type?: number;
      };
    }>;
    next_offset?: number;
    translation_status?: number;
  };
};

type ShopeeOrderDetail =
  NonNullable<NonNullable<NonNullable<ShopeeOrderListResponse['new_data']>['order_or_checkout_data']>[number]['order_list_detail']>;

const shopeeOrderListApiMatcher = 'shopee.tw/api/v4/order/get_all_order_and_checkout_list';
const shopeeCurrencyDivisor = 100000;
const shopeeImageBaseUrl = 'https://cf.shopee.tw/file/';

const returnedStatusPattern =
  /(^|[_\W])(refunded|returned|refund_completed|return_completed|refundcomplete|returncomplete)([_\W]|$)/i;
const canceledStatusPattern =
  /(^|[_\W])(cancelled|canceled|order_cancelled|order_canceled)([_\W]|$)/i;
const returnedTextSignals = ['已退款', '退款完成', '已退貨', '退貨完成'];
const canceledTextSignals = ['已取消', '訂單已取消', '訂單取消'];

const taipeiDateFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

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

function normalizeShopeeAmount(value: number | undefined): number | undefined {
  if (!Number.isFinite(value)) {
    return undefined;
  }

  const normalizedValue = value as number;
  return Math.round(normalizedValue / shopeeCurrencyDivisor);
}

function normalizeShopeeQuantity(value: number | undefined): number {
  return Number.isFinite(value) && value! > 0 ? Math.round(value!) : 1;
}

function readShopeeToken(token: ShopeeTextToken | undefined): string | undefined {
  return readString(token?.text);
}

function formatShopeeTimestamp(value: number | undefined): string | undefined {
  if (!Number.isFinite(value)) {
    return undefined;
  }

  const timestamp = value! > 1_000_000_000_000 ? value! : value! * 1000;
  return taipeiDateFormatter.format(new Date(timestamp)).replace(',', '');
}

function buildShopeeProductName(item: ShopeeOrderItem): string | undefined {
  const name = readString(item.name);
  const modelName = readString(item.model_name);

  if (!name) {
    return undefined;
  }

  if (!modelName || name.includes(modelName)) {
    return name;
  }

  return `${name} ${modelName}`;
}

function buildShopeeProductUrl(item: ShopeeOrderItem): string | undefined {
  if (!Number.isFinite(item.shop_id) || !Number.isFinite(item.item_id)) {
    return undefined;
  }

  return `https://shopee.tw/product/${item.shop_id}/${item.item_id}`;
}

function buildShopeeImageUrl(image: string | undefined): string | undefined {
  const normalized = readString(image);
  if (!normalized) {
    return undefined;
  }

  if (/^https?:\/\//i.test(normalized)) {
    return normalized;
  }

  return `${shopeeImageBaseUrl}${normalized}`;
}

function collectShopeeStatusTexts(detail: ShopeeOrderDetail): string[] {
  return [
    readShopeeToken(detail?.status?.status_label),
    readShopeeToken(detail?.status?.header_text),
    readShopeeToken(detail?.status?.list_view_status_label),
    readString(detail?.shipping?.tracking_info?.description),
  ].filter((value): value is string => Boolean(value));
}

function isExplicitReturnedStatus(values: string[]): boolean {
  return values.some((value) => returnedStatusPattern.test(value) || returnedTextSignals.some((signal) => value.includes(signal)));
}

function isCanceledStatus(values: string[]): boolean {
  return values.some((value) => canceledStatusPattern.test(value) || canceledTextSignals.some((signal) => value.includes(signal)));
}

function mapShopeeStatus(values: string[]): PurchaseStatus {
  return isExplicitReturnedStatus(values) ? 'returned' : 'completed';
}

function isShopeeOrderListResponse(value: unknown): value is ShopeeOrderListResponse {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as ShopeeOrderListResponse;
  return Array.isArray(candidate.new_data?.order_or_checkout_data);
}

export function isShopeePurchaseHistoryRoute(url: URL): boolean {
  return url.pathname.toLowerCase().includes('/user/purchase');
}

export function extractShopeeRecordsFromNetwork(payload: NetworkCapturePayload): ExtractedPurchaseRecord[] {
  if (!payload.url.includes(shopeeOrderListApiMatcher) || !isShopeeOrderListResponse(payload.response)) {
    return [];
  }

  if (payload.response.error && payload.response.error !== 0) {
    return [];
  }

  return (payload.response.new_data?.order_or_checkout_data ?? []).flatMap((entry) => {
    const orderDetail = entry.order_list_detail;
    if (!orderDetail) {
      return [];
    }

    const infoCard = orderDetail.info_card;
    if (!infoCard?.order_id) {
      return [];
    }

    const statusTexts = collectShopeeStatusTexts(orderDetail);
    if (isCanceledStatus(statusTexts)) {
      return [];
    }

    const orderId = String(infoCard.order_id);
    const purchaseDate =
      formatShopeeTimestamp(orderDetail.shipping?.tracking_info?.ctime) ?? new Date().toISOString().slice(0, 10);
    const orderSubtotal = normalizeShopeeAmount(infoCard.subtotal);
    const orderFinalTotal = normalizeShopeeAmount(infoCard.final_total);

    return (infoCard.order_list_cards ?? []).flatMap((card) => {
      const shopName = readString(card.shop_info?.shop_name);
      const shopId = card.shop_info?.shop_id;

      return (card.product_info?.item_groups ?? []).flatMap((group) =>
        (group.items ?? []).flatMap((item, itemIndex) => {
          const productName = buildShopeeProductName(item);
          if (!productName) {
            return [];
          }

          const quantity = normalizeShopeeQuantity(item.amount);
          const unitPrice = normalizeShopeeAmount(item.order_price) ?? normalizeShopeeAmount(item.item_price) ?? 0;
          const totalAmount = unitPrice * quantity;
          const lineItemKeyParts = [
            Number.isFinite(shopId) ? String(shopId) : '',
            Number.isFinite(item.item_id) ? String(item.item_id) : '',
            Number.isFinite(item.model_id) ? String(item.model_id) : '',
            Number.isFinite(item.snapshot_id) ? String(item.snapshot_id) : '',
            String(itemIndex + 1),
          ].filter(Boolean);

          return [
            {
              platform: 'shopee' as const,
              orderId,
              productName,
              productUrl: buildShopeeProductUrl(item),
              imageUrl: buildShopeeImageUrl(item.image),
              price: unitPrice,
              quantity,
              totalAmount,
              purchaseDate,
              shopName,
              status: mapShopeeStatus(statusTexts),
              raw: {
                source: 'network',
                statusText: statusTexts.join(' | '),
                lineItemKey: lineItemKeyParts.join(':'),
                shopId,
                itemId: item.item_id,
                modelId: item.model_id,
                snapshotId: item.snapshot_id,
                itemStatus: item.status,
                itemPriceRaw: item.item_price,
                orderPriceRaw: item.order_price,
                priceBeforeDiscountRaw: item.price_before_discount,
                orderSubtotal,
                orderFinalTotal,
                purchaseDateSource: orderDetail.shipping?.tracking_info?.ctime ? 'shipping.tracking_info.ctime' : 'fallback-today',
                trackingDescription: readString(orderDetail.shipping?.tracking_info?.description),
                listType: orderDetail.list_type,
                totalNumItems: card.product_info?.total_num_items,
                productCount: infoCard.product_count,
                shopUsername: readString(card.shop_info?.username),
              },
            },
          ];
        }),
      );
    });
  });
}

const heuristicAdapter = createHeuristicAdapter({
  platform: 'shopee',
  hosts: ['shopee.tw'],
  success: {
    urlHints: ['checkout', 'purchase', 'order'],
    textSignals: ['訂單已成立', '感謝您的購買', '訂單編號', '付款成功'],
    containerSelectors: ['section', 'article', 'div[class*="checkout"]', 'div[class*="order"]'],
    minContainerCount: 1,
  },
  history: {
    urlHints: ['purchase', 'order', 'user'],
    textSignals: ['我的購買清單', '全部訂單', '待收貨', '訂單詳情'],
    containerSelectors: ['section', 'article', 'div[class*="order"]', 'div[class*="purchase"]'],
    minContainerCount: 2,
  },
  orderSelectors: ['section', 'article', '[class*="order"]', '[class*="item"]'],
  productSelectors: ['[data-sqe="item-name"]', '[class*="item-name"]', '[class*="product"] a', 'h1', 'h2', 'h3'],
  productLinkSelectors: ['a[href*="/product/"]', 'a[href*="/item/"]', 'a[href*="/product"]'],
  imageSelectors: ['img[src*="cf.shopee"]', 'img'],
});

export const shopeeAdapter: PlatformAdapter = {
  ...heuristicAdapter,
  shouldInstallNetworkBridge(url) {
    return isShopeePurchaseHistoryRoute(url);
  },
  networkMatchers: [shopeeOrderListApiMatcher],
  async handleNetworkResponse(payload, context): Promise<NetworkCaptureResult> {
    if (!isShopeePurchaseHistoryRoute(context.url)) {
      return null;
    }

    const records = extractShopeeRecordsFromNetwork(payload);
    if (records.length === 0) {
      return null;
    }

    return {
      pageKind: 'history',
      records,
    };
  },
};
