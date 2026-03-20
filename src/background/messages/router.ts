import {
  type ContentFetchYahooIsoReduxDataMessage,
  type ContentInstallNetworkBridgeMessage,
  type OrdersDeleteMessage,
  type OrdersRefreshActiveTabMessage,
  type OrdersSetHiddenMessage,
  createErrorResponse,
  createSuccessResponse,
  type AppResponse,
  type OrdersChangedMessage,
  type OrdersListMessage,
  type OrdersUpsertFromContentMessage,
  type RuntimeMessage,
} from '../../shared/messaging/contracts';
import { installNetworkBridgeInTab } from '../services/network-bridge-service';
import { fetchYahooIsoReduxDataInTab } from '../services/page-state-service';
import { refreshPurchasesInActiveTab } from '../services/active-tab-refresh-service';
import {
  deletePurchases,
  listPurchases,
  setPurchasesHidden,
  upsertPurchasesFromContent,
} from '../services/purchase-service';

function isOrdersListMessage(message: RuntimeMessage): message is OrdersListMessage {
  return message.type === 'orders.list' && typeof message.payload === 'object' && message.payload !== null;
}

function isValidMutationSelector(
  selector: OrdersDeleteMessage['payload']['selector'] | OrdersSetHiddenMessage['payload']['selector'],
): boolean {
  if (!selector || typeof selector !== 'object') {
    return false;
  }

  const hasAll = selector.all === true;
  const hasIds = Array.isArray(selector.ids) && selector.ids.every((id) => typeof id === 'string');

  return Number(hasAll) + Number(hasIds) === 1;
}

function isOrdersDeleteMessage(message: RuntimeMessage): message is OrdersDeleteMessage {
  return (
    message.type === 'orders.delete' &&
    typeof message.payload === 'object' &&
    message.payload !== null &&
    isValidMutationSelector(message.payload.selector)
  );
}

function isOrdersSetHiddenMessage(message: RuntimeMessage): message is OrdersSetHiddenMessage {
  return (
    message.type === 'orders.setHidden' &&
    typeof message.payload === 'object' &&
    message.payload !== null &&
    typeof message.payload.hidden === 'boolean' &&
    isValidMutationSelector(message.payload.selector)
  );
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

function isOrdersRefreshActiveTabMessage(message: RuntimeMessage): message is OrdersRefreshActiveTabMessage {
  return (
    message.type === 'orders.refreshActiveTab' &&
    typeof message.payload === 'object' &&
    message.payload !== null
  );
}

function isFetchYahooIsoReduxDataMessage(message: RuntimeMessage): message is ContentFetchYahooIsoReduxDataMessage {
  return (
    message.type === 'content.fetchYahooIsoReduxData' &&
    typeof message.payload === 'object' &&
    message.payload !== null
  );
}

function notifyOrdersChanged(ids: string[], reason: OrdersChangedMessage['payload']['reason'] = 'upsert'): void {
  if (ids.length === 0) {
    return;
  }

  const message: OrdersChangedMessage = {
    type: 'orders.changed',
    payload: {
      reason,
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
      notifyOrdersChanged(result.ids, 'upsert');
      return createSuccessResponse(result);
    }

    case 'orders.delete': {
      if (!isOrdersDeleteMessage(message)) {
        return createErrorResponse('INVALID_PAYLOAD', 'orders.delete payload is invalid.');
      }

      const result = await deletePurchases(message.payload.selector);
      notifyOrdersChanged(result.ids, 'delete');
      return createSuccessResponse(result);
    }

    case 'orders.setHidden': {
      if (!isOrdersSetHiddenMessage(message)) {
        return createErrorResponse('INVALID_PAYLOAD', 'orders.setHidden payload is invalid.');
      }

      const result = await setPurchasesHidden(message.payload.selector, message.payload.hidden);
      notifyOrdersChanged(result.ids, 'visibility');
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

    case 'orders.refreshActiveTab': {
      if (!isOrdersRefreshActiveTabMessage(message)) {
        return createErrorResponse('INVALID_PAYLOAD', 'orders.refreshActiveTab payload is invalid.');
      }

      const result = await refreshPurchasesInActiveTab(message.payload.showAlert !== false);
      return createSuccessResponse(result);
    }

    case 'content.fetchYahooIsoReduxData': {
      if (!isFetchYahooIsoReduxDataMessage(message)) {
        return createErrorResponse('INVALID_PAYLOAD', 'content.fetchYahooIsoReduxData payload is invalid.');
      }

      if (typeof sender?.tab?.id !== 'number') {
        return createErrorResponse('MISSING_TAB', 'The sender tab is required to fetch Yahoo page state.');
      }

      const result = await fetchYahooIsoReduxDataInTab(sender.tab.id);
      return createSuccessResponse(result);
    }

    default:
      return createErrorResponse('UNSUPPORTED_MESSAGE', 'This message is not handled by the background worker.');
  }
}
