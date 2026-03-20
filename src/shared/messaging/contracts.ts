import type {
  ExtractedPurchaseRecord,
  OrderPageKind,
  PurchaseListQuery,
  PurchasePlatform,
  PurchaseRecord,
} from '../models/purchase';

export type AppError = {
  code: string;
  message: string;
};

export type AppResponse<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      error: AppError;
    };

export type OrdersUpsertFromContentMessage = {
  type: 'orders.upsertFromContent';
  payload: {
    source: 'content';
    platform: PurchasePlatform;
    pageKind: OrderPageKind;
    url: string;
    records: ExtractedPurchaseRecord[];
  };
};

export type OrdersListMessage = {
  type: 'orders.list';
  payload: {
    query: PurchaseListQuery;
  };
};

export type OrdersMutationSelector = {
  ids?: string[];
  all?: boolean;
};

export type OrdersDeleteMessage = {
  type: 'orders.delete';
  payload: {
    selector: OrdersMutationSelector;
  };
};

export type OrdersSetHiddenMessage = {
  type: 'orders.setHidden';
  payload: {
    selector: OrdersMutationSelector;
    hidden: boolean;
  };
};

export type OrdersRefreshActiveTabMessage = {
  type: 'orders.refreshActiveTab';
  payload: {
    showAlert?: boolean;
  };
};

export type ContentInstallNetworkBridgeMessage = {
  type: 'content.installNetworkBridge';
  payload: {
    matchers: string[];
  };
};

export type ContentRefreshPageCaptureMessage = {
  type: 'content.refreshPageCapture';
  payload: {
    showAlert?: boolean;
  };
};

export type ContentFetchYahooIsoReduxDataMessage = {
  type: 'content.fetchYahooIsoReduxData';
  payload: Record<string, never>;
};

export type OrdersChangedMessage = {
  type: 'orders.changed';
  payload: {
    reason: 'upsert' | 'delete' | 'visibility';
    ids: string[];
    timestamp: string;
  };
};

export type RuntimeMessage =
  | OrdersUpsertFromContentMessage
  | OrdersListMessage
  | OrdersDeleteMessage
  | OrdersSetHiddenMessage
  | OrdersRefreshActiveTabMessage
  | ContentInstallNetworkBridgeMessage
  | ContentRefreshPageCaptureMessage
  | ContentFetchYahooIsoReduxDataMessage
  | OrdersChangedMessage;

export type OrdersUpsertResult = {
  inserted: number;
  updated: number;
  ids: string[];
};

export type OrdersListResult = {
  records: PurchaseRecord[];
  total: number;
};

export type OrdersMutationResult = {
  affected: number;
  ids: string[];
};

export type ContentRefreshPageCaptureResult = {
  platform?: PurchasePlatform;
  pageKind?: OrderPageKind;
  url: string;
  recordCount: number;
  inserted: number;
  updated: number;
  hadNewRecords: boolean;
  alerted: boolean;
  message: string;
};

export type OrdersRefreshActiveTabResult = ContentRefreshPageCaptureResult & {
  tabId: number;
};

export type ContentInstallNetworkBridgeResult = {
  installed: boolean;
};

export type ContentFetchYahooIsoReduxDataResult = {
  data: unknown | null;
};

const runtimeMessageTypes = new Set<RuntimeMessage['type']>([
  'orders.upsertFromContent',
  'orders.list',
  'orders.delete',
  'orders.setHidden',
  'orders.refreshActiveTab',
  'content.installNetworkBridge',
  'content.refreshPageCapture',
  'content.fetchYahooIsoReduxData',
  'orders.changed',
]);

export function isRuntimeMessage(value: unknown): value is RuntimeMessage {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Partial<RuntimeMessage>;
  return typeof candidate.type === 'string' && runtimeMessageTypes.has(candidate.type as RuntimeMessage['type']);
}

export function createSuccessResponse<T>(data: T): AppResponse<T> {
  return {
    ok: true,
    data,
  };
}

export function createErrorResponse(code: string, message: string): AppResponse<never> {
  return {
    ok: false,
    error: {
      code,
      message,
    },
  };
}
