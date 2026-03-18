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

export type ContentInstallNetworkBridgeMessage = {
  type: 'content.installNetworkBridge';
  payload: {
    matchers: string[];
  };
};

export type OrdersChangedMessage = {
  type: 'orders.changed';
  payload: {
    reason: 'upsert';
    ids: string[];
    timestamp: string;
  };
};

export type RuntimeMessage =
  | OrdersUpsertFromContentMessage
  | OrdersListMessage
  | ContentInstallNetworkBridgeMessage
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

export type ContentInstallNetworkBridgeResult = {
  installed: boolean;
};

const runtimeMessageTypes = new Set<RuntimeMessage['type']>([
  'orders.upsertFromContent',
  'orders.list',
  'content.installNetworkBridge',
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
