import {
  type ContentInstallNetworkBridgeMessage,
  createErrorResponse,
  createSuccessResponse,
  type AppResponse,
  type OrdersChangedMessage,
  type OrdersListMessage,
  type OrdersUpsertFromContentMessage,
  type RuntimeMessage,
} from '../../shared/messaging/contracts';
import { installNetworkBridgeInTab } from '../services/network-bridge-service';
import { listPurchases, upsertPurchasesFromContent } from '../services/purchase-service';

function isOrdersListMessage(message: RuntimeMessage): message is OrdersListMessage {
  return message.type === 'orders.list' && typeof message.payload === 'object' && message.payload !== null;
}

function isOrdersUpsertMessage(message: RuntimeMessage): message is OrdersUpsertFromContentMessage {
  return (
    message.type === 'orders.upsertFromContent' &&
    typeof message.payload === 'object' &&
    message.payload !== null &&
    message.payload.source === 'content' &&
    Array.isArray(message.payload.records) &&
    typeof message.payload.url === 'string'
  );
}

function isInstallNetworkBridgeMessage(message: RuntimeMessage): message is ContentInstallNetworkBridgeMessage {
  return (
    message.type === 'content.installNetworkBridge' &&
    typeof message.payload === 'object' &&
    message.payload !== null &&
    Array.isArray(message.payload.matchers)
  );
}

function notifyOrdersChanged(ids: string[]): void {
  if (ids.length === 0) {
    return;
  }

  const message: OrdersChangedMessage = {
    type: 'orders.changed',
    payload: {
      reason: 'upsert',
      ids,
      timestamp: new Date().toISOString(),
    },
  };

  chrome.runtime.sendMessage(message, () => {
    void chrome.runtime.lastError;
  });
}

export async function handleRuntimeMessage(
  message: RuntimeMessage,
  sender?: chrome.runtime.MessageSender,
): Promise<AppResponse<unknown>> {
  switch (message.type) {
    case 'orders.list': {
      if (!isOrdersListMessage(message)) {
        return createErrorResponse('INVALID_PAYLOAD', 'orders.list payload is invalid.');
      }

      const result = await listPurchases(message.payload.query);
      return createSuccessResponse(result);
    }

    case 'orders.upsertFromContent': {
      if (!isOrdersUpsertMessage(message)) {
        return createErrorResponse('INVALID_PAYLOAD', 'orders.upsertFromContent payload is invalid.');
      }

      const result = await upsertPurchasesFromContent(message.payload);
      notifyOrdersChanged(result.ids);
      return createSuccessResponse(result);
    }

    case 'content.installNetworkBridge': {
      if (!isInstallNetworkBridgeMessage(message)) {
        return createErrorResponse('INVALID_PAYLOAD', 'content.installNetworkBridge payload is invalid.');
      }

      if (typeof sender?.tab?.id !== 'number') {
        return createErrorResponse('MISSING_TAB', 'The sender tab is required to install the network bridge.');
      }

      const result = await installNetworkBridgeInTab(sender.tab.id, message.payload.matchers);
      return createSuccessResponse(result);
    }

    default:
      return createErrorResponse('UNSUPPORTED_MESSAGE', 'This message is not handled by the background worker.');
  }
}
