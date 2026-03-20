import type {
  AppResponse,
  ContentRefreshPageCaptureMessage,
  ContentRefreshPageCaptureResult,
  OrdersRefreshActiveTabResult,
} from '../../shared/messaging/contracts';

function isNoReceiverError(message: string): boolean {
  return /receiving end does not exist|could not establish connection/i.test(message);
}

function sendTabMessage<T>(tabId: number, message: ContentRefreshPageCaptureMessage): Promise<AppResponse<T>> {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response: AppResponse<T> | undefined) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }

      if (!response) {
        reject(new Error('No response received from content script.'));
        return;
      }

      resolve(response);
    });
  });
}

export async function refreshPurchasesInActiveTab(showAlert = true): Promise<OrdersRefreshActiveTabResult> {
  const [activeTab] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });

  if (typeof activeTab?.id !== 'number') {
    throw new Error('找不到目前作用中的分頁。');
  }

  let response: AppResponse<ContentRefreshPageCaptureResult>;

  try {
    response = await sendTabMessage<ContentRefreshPageCaptureResult>(activeTab.id, {
      type: 'content.refreshPageCapture',
      payload: {
        showAlert,
      },
    });
  } catch (error) {
    if (error instanceof Error && isNoReceiverError(error.message)) {
      throw new Error('目前分頁不是支援的電商平台頁面。');
    }

    throw error;
  }

  if (!response.ok) {
    throw new Error(response.error.message);
  }

  return {
    tabId: activeTab.id,
    ...response.data,
  };
}
