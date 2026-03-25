import type { ExtractedPurchaseRecord, PurchaseStatus } from '../../shared/models/purchase';
import type { NetworkCapturePayload, NetworkCaptureResult, PlatformAdapter } from './types';
import { createHeuristicAdapter } from './common';

type PchomeOrderDetailItem = {
  Id?: string;
  ProdId?: string;
  ProdName?: string;
  ProdPrice?: number;
  SpecName?: string;
  Qty?: number;
  SubTotal?: number;
  RefundStatus?: string;
  ImgUrl?: string;
  ItemPIc?: Array<{
    PicType?: string;
    PicUrl?: string;
  }>;
  ItemPic?: Array<{
    PicType?: string;
    PicUrl?: string;
  }>;
  Platshop?: string;
};

type PchomeOrderDetailResponse = Record<
  string,
  {
    Detail?: Record<string, PchomeOrderDetailItem>;
  }
>;

const pchomeDetailApiMatcher = 'ecvip.pchome.com.tw/fsapi/order/v1/detail';

const returnedRefundStatuses = ['refundcomplete', 'refundsuccess', 'returncomplete', 'returned'];

function inferPchomePurchaseDate(orderId: string): string {
  const matched = orderId.match(/^(\d{4})(\d{2})(\d{2})/);

  if (!matched) {
    return new Date().toISOString().slice(0, 10);
  }

  return `${matched[1]}-${matched[2]}-${matched[3]}`;
}

function mapPchomeRefundStatus(value: string | undefined): PurchaseStatus {
  const normalized = value?.trim().toLowerCase() ?? '';

  return returnedRefundStatuses.some((status) => normalized.includes(status)) ? 'returned' : 'completed';
}

function buildPchomeProductUrl(prodId: string | undefined): string | undefined {
  if (!prodId) {
    return undefined;
  }

  return `https://24h.pchome.com.tw/prod/${prodId.replace(/-000$/, '')}`;
}

function getPchomeImageUrl(item: PchomeOrderDetailItem): string | undefined {
  const pictureGroups = [item.ItemPIc, item.ItemPic];

  for (const group of pictureGroups) {
    const matched = group?.find((picture) => typeof picture.PicUrl === 'string' && picture.PicUrl.trim().length > 0);
    if (matched?.PicUrl) {
      return matched.PicUrl;
    }
  }

  return item.ImgUrl || undefined;
}

export function isPchomeLikelyOrderRoute(url: URL): boolean {
  const pathname = url.pathname.toLowerCase();
  const search = url.search.toLowerCase();
  const combined = `${pathname}${search}`;

  return /(^|\/)(order|myaccount|account)(\/|$)/i.test(pathname) || combined.includes('order');
}

function isPchomeOrderDetailResponse(value: unknown): value is PchomeOrderDetailResponse {
  return typeof value === 'object' && value !== null;
}

export function extractPchomeRecordsFromNetwork(payload: NetworkCapturePayload): ExtractedPurchaseRecord[] {
  if (!payload.url.includes(pchomeDetailApiMatcher) || !isPchomeOrderDetailResponse(payload.response)) {
    return [];
  }

  return Object.entries(payload.response).flatMap(([orderId, orderEnvelope]) => {
    const purchaseDate = inferPchomePurchaseDate(orderId);
    const detailItems = Object.values(orderEnvelope.Detail ?? {});

    return detailItems
      .filter((item) => typeof item.ProdName === 'string' && item.ProdName.trim().length > 0)
      .map((item) => ({
        platform: 'pchome' as const,
        orderId,
        productName: item.SpecName?.trim() ? `${item.ProdName} ${item.SpecName.trim()}` : item.ProdName!.trim(),
        productUrl: buildPchomeProductUrl(item.ProdId),
        imageUrl: getPchomeImageUrl(item),
        price: item.ProdPrice ?? 0,
        quantity: item.Qty ?? 1,
        totalAmount: item.SubTotal ?? (item.ProdPrice ?? 0) * (item.Qty ?? 1),
        purchaseDate,
        shopName: item.Platshop && item.Platshop !== 'none' ? item.Platshop : undefined,
        status: mapPchomeRefundStatus(item.RefundStatus),
        raw: {
          source: 'network',
          refundStatus: item.RefundStatus,
          prodId: item.ProdId,
          itemId: item.Id,
          lineItemKey: item.ProdId || item.Id || item.ProdName,
          specName: item.SpecName,
          purchaseDateSource: 'order-id-prefix',
        },
      }));
  });
}

const heuristicAdapter = createHeuristicAdapter({
  platform: 'pchome',
  hosts: ['pchome.com.tw'],
  success: {
    urlHints: ['order', 'checkout', 'finish'],
    textSignals: ['訂單成立', '訂購完成', '感謝您的訂購', '訂單編號'],
    containerSelectors: ['section[class*="order"]', 'article[class*="order"]', 'li[class*="item"]'],
    minContainerCount: 1,
  },
  history: {
    urlHints: ['order', 'account', 'myaccount'],
    textSignals: ['訂單查詢', '訂單列表', '購買清單', '歷史訂單'],
    containerSelectors: ['section[class*="order"]', 'article[class*="order"]', 'li[class*="order"]'],
    minContainerCount: 2,
  },
  orderSelectors: ['article', 'section', 'li', '[class*="order"]', '[class*="item"]'],
  productSelectors: ['[class*="prodName"]', '[class*="product"] a', 'h1', 'h2', 'h3', 'a[href*="prod"]'],
  productLinkSelectors: ['a[href*="prod"]', 'a[href*="item"]', 'a[href*="product"]'],
  imageSelectors: ['img[src*="ecimg"]', 'img'],
});

export const pchomeAdapter: PlatformAdapter = {
  ...heuristicAdapter,
  shouldInstallNetworkBridge(url) {
    return isPchomeLikelyOrderRoute(url);
  },
  networkMatchers: [pchomeDetailApiMatcher],
  async handleNetworkResponse(payload): Promise<NetworkCaptureResult> {
    const records = extractPchomeRecordsFromNetwork(payload);

    if (records.length === 0) {
      return null;
    }

    return {
      pageKind: 'history',
      records,
    };
  },
};
