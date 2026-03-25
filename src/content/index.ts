import type {
  ContentFetchYahooIsoReduxDataResult,
  ContentInstallNetworkBridgeResult,
  ContentRefreshPageCaptureMessage,
  ContentRefreshPageCaptureResult,
  OrdersUpsertResult,
} from '../shared/messaging/contracts';
import {
  createErrorResponse,
  createSuccessResponse,
} from '../shared/messaging/contracts';
import type {
  ExtractedPurchaseRecord,
  OrderPageKind,
  PurchasePlatform,
} from '../shared/models/purchase';
import { expectSuccess } from '../shared/messaging/runtime';
import { attachYahooIsoReduxData } from './adapters/yahoo';
import type { NetworkCapturePayload } from './adapters/types';
import { getAdapterForUrl } from './adapters';

let started = false;
let lastUrl = window.location.href;
let scanTimer: number | undefined;
let networkBridgeInstalled = false;
let activeBridgeMatchers: string[] = [];
const bridgeMessageSource = 'ec-order-aggregator';
const bridgeMessageType = 'network-response';
const syncSignatureSet = new Set<string>();
const syncSignatureQueue: string[] = [];

type ActivePageContext = {
  adapter: NonNullable<ReturnType<typeof getAdapterForUrl>>;
  url: URL;
  pageKind: OrderPageKind;
};

function buildSignature(pageKind: OrderPageKind, url: string, records: ExtractedPurchaseRecord[]): string {
  return JSON.stringify({
    pageKind,
    url,
    records: records.map((record) => [
      record.orderId ?? '',
      record.productName,
      record.totalAmount,
      record.purchaseDate,
      record.status,
    ]),
  });
}

function buildUpsertMessage(args: {
  records: ExtractedPurchaseRecord[];
  pageKind: OrderPageKind;
  url: string;
  platform: NonNullable<ReturnType<typeof getAdapterForUrl>>['platform'];
}) {
  return {
    type: 'orders.upsertFromContent' as const,
    payload: {
      source: 'content' as const,
      platform: args.platform,
      pageKind: args.pageKind,
      url: args.url,
      records: args.records,
    },
  };
}

function rememberSignature(signature: string): boolean {
  if (syncSignatureSet.has(signature)) {
    return false;
  }

  syncSignatureSet.add(signature);
  syncSignatureQueue.push(signature);

  if (syncSignatureQueue.length > 80) {
    const oldestSignature = syncSignatureQueue.shift();
    if (oldestSignature) {
      syncSignatureSet.delete(oldestSignature);
    }
  }

  return true;
}

function forgetSignature(signature: string): void {
  syncSignatureSet.delete(signature);
  const index = syncSignatureQueue.indexOf(signature);

  if (index >= 0) {
    syncSignatureQueue.splice(index, 1);
  }
}

function resetSyncSignatures(): void {
  syncSignatureSet.clear();
  syncSignatureQueue.splice(0, syncSignatureQueue.length);
}

function isBridgeNetworkPayload(value: unknown): value is {
  source: string;
  type: string;
  payload: NetworkCapturePayload;
} {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as {
    source?: string;
    type?: string;
    payload?: NetworkCapturePayload;
  };

  return (
    candidate.source === bridgeMessageSource &&
    candidate.type === bridgeMessageType &&
    !!candidate.payload &&
    typeof candidate.payload.url === 'string' &&
    typeof candidate.payload.method === 'string' &&
    Object.prototype.hasOwnProperty.call(candidate.payload, 'response')
  );
}

function isContentRefreshPageCaptureMessage(value: unknown): value is ContentRefreshPageCaptureMessage {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Partial<ContentRefreshPageCaptureMessage>;
  return candidate.type === 'content.refreshPageCapture' && typeof candidate.payload === 'object' && candidate.payload !== null;
}

function resolveCurrentPageContext(): ActivePageContext | null {
  const adapter = getAdapterForUrl(window.location.href);
  if (!adapter) {
    return null;
  }

  const url = new URL(window.location.href);
  const pageKind = adapter.isOrderSuccessPage(document, url)
    ? 'success'
    : adapter.isOrderHistoryPage(document, url)
      ? 'history'
      : null;

  if (!pageKind) {
    return null;
  }

  return {
    adapter,
    url,
    pageKind,
  };
}

async function fetchYahooIsoReduxData(): Promise<unknown | null> {
  try {
    const result = await expectSuccess<ContentFetchYahooIsoReduxDataResult>({
      type: 'content.fetchYahooIsoReduxData',
      payload: {},
    });

    return result.data;
  } catch (error) {
    console.warn('[EC Order Aggregator] Failed to fetch Yahoo window.ISO_REDUX_DATA.', error);
    return null;
  }
}

async function extractRecordsFromCurrentPage(pageContext: ActivePageContext): Promise<ExtractedPurchaseRecord[]> {
  if (pageContext.adapter.platform !== 'yahoo' || pageContext.pageKind !== 'history') {
    return pageContext.adapter.extract(document, pageContext.pageKind, pageContext.url);
  }

  const yahooState = await fetchYahooIsoReduxData();
  attachYahooIsoReduxData(document, yahooState);

  return pageContext.adapter.extract(document, pageContext.pageKind, pageContext.url);
}

async function ensureNetworkBridge(): Promise<void> {
  const adapter = getAdapterForUrl(window.location.href);
  if (!adapter?.networkMatchers?.length) {
    activeBridgeMatchers = [];
    return;
  }

  const currentUrl = new URL(window.location.href);
  const shouldInstall =
    adapter.shouldInstallNetworkBridge?.(currentUrl) ??
    resolveCurrentPageContext()?.adapter.platform === adapter.platform;
  const matchers = shouldInstall ? adapter.networkMatchers : [];

  if (activeBridgeMatchers.length === matchers.length && activeBridgeMatchers.every((matcher, index) => matcher === matchers[index])) {
    return;
  }

  if (!networkBridgeInstalled && matchers.length === 0) {
    activeBridgeMatchers = [];
    return;
  }

  try {
    await expectSuccess<ContentInstallNetworkBridgeResult>({
      type: 'content.installNetworkBridge',
      payload: {
        matchers,
      },
    });
    networkBridgeInstalled = true;
    activeBridgeMatchers = [...matchers];
  } catch (error) {
    console.warn('[EC Order Aggregator] Failed to install the network bridge.', error);
  }
}

async function syncRecords(args: {
  platform: PurchasePlatform;
  pageKind: OrderPageKind;
  url: string;
  records: ExtractedPurchaseRecord[];
  reason: string;
  force?: boolean;
}): Promise<OrdersUpsertResult | null> {
  const signature = `${args.platform}:${buildSignature(args.pageKind, args.url, args.records)}`;
  const signatureWasNew = rememberSignature(signature);

  if (!args.force && !signatureWasNew) {
    return null;
  }

  try {
    return await expectSuccess<OrdersUpsertResult>(
      buildUpsertMessage({
        platform: args.platform,
        pageKind: args.pageKind,
        url: args.url,
        records: args.records,
      }),
    );
  } catch (error) {
    if (signatureWasNew) {
      forgetSignature(signature);
    }
    console.warn(`[EC Order Aggregator] Failed to sync extracted records after ${args.reason}.`, error);
    throw error;
  }
}

async function scanPage(reason: string): Promise<void> {
  await ensureNetworkBridge();

  let pageContext = resolveCurrentPageContext();
  if (!pageContext) {
    return;
  }

  const records = await extractRecordsFromCurrentPage(pageContext);
  if (records.length === 0) {
    return;
  }

  await syncRecords({
    platform: pageContext.adapter.platform,
    pageKind: pageContext.pageKind,
    url: pageContext.url.toString(),
    records,
    reason,
  });
}

function showRefreshAlert(message: string, enabled: boolean): boolean {
  if (!enabled) {
    return false;
  }

  window.alert(message);
  return true;
}

async function refreshCurrentPageCapture(showAlert: boolean): Promise<ContentRefreshPageCaptureResult> {
  await ensureNetworkBridge();

  const adapter = getAdapterForUrl(window.location.href);
  if (!adapter) {
    return {
      url: window.location.href,
      recordCount: 0,
      inserted: 0,
      updated: 0,
      hadNewRecords: false,
      alerted: false,
      message: '目前頁面不是支援的電商平台頁面。',
    };
  }

  const pageContext = resolveCurrentPageContext();
  if (!pageContext) {
    const message = '刷新完成，目前頁面不是訂單相關頁面，沒有新增紀錄。';

    return {
      platform: adapter.platform,
      url: window.location.href,
      recordCount: 0,
      inserted: 0,
      updated: 0,
      hadNewRecords: false,
      alerted: showRefreshAlert(message, showAlert),
      message,
    };
  }

  const records = await extractRecordsFromCurrentPage(pageContext);
  if (records.length === 0) {
    const message = '刷新完成，目前頁面沒有可擷取的訂單紀錄。';

    return {
      platform: adapter.platform,
      pageKind: pageContext.pageKind,
      url: window.location.href,
      recordCount: 0,
      inserted: 0,
      updated: 0,
      hadNewRecords: false,
      alerted: showRefreshAlert(message, showAlert),
      message,
    };
  }

  const upsertResult = await syncRecords({
    platform: adapter.platform,
    pageKind: pageContext.pageKind,
    url: pageContext.url.toString(),
    records,
    reason: 'manual-refresh',
    force: true,
  });
  const inserted = upsertResult?.inserted ?? 0;
  const updated = upsertResult?.updated ?? 0;
  const hadNewRecords = inserted > 0;
  const message = hadNewRecords
    ? `刷新成功，新增 ${inserted} 筆紀錄。`
    : updated > 0
      ? `刷新成功，沒有新增紀錄，已重新比對 ${updated} 筆既有紀錄。`
      : '刷新成功，沒有新增紀錄。';

  return {
    platform: adapter.platform,
    pageKind: pageContext.pageKind,
    url: window.location.href,
    recordCount: records.length,
    inserted,
    updated,
    hadNewRecords,
    alerted: showRefreshAlert(message, showAlert),
    message,
  };
}

async function handleNetworkCapture(payload: NetworkCapturePayload): Promise<void> {
  const adapter = getAdapterForUrl(window.location.href);
  if (!adapter?.handleNetworkResponse) {
    return;
  }

  const result = await adapter.handleNetworkResponse(payload, {
    document,
    url: new URL(window.location.href),
  });
  if (!result || result.records.length === 0) {
    return;
  }

  await syncRecords({
    platform: adapter.platform,
    pageKind: result.pageKind,
    url: payload.url,
    records: result.records,
    reason: 'network-capture',
  });
}

function scheduleScan(reason: string): void {
  if (scanTimer) {
    window.clearTimeout(scanTimer);
  }

  scanTimer = window.setTimeout(() => {
    void scanPage(reason);
  }, 350);
}

function dispatchRouteChange(): void {
  if (window.location.href === lastUrl) {
    return;
  }

  lastUrl = window.location.href;
  resetSyncSignatures();
  void ensureNetworkBridge();
  scheduleScan('route-change');
}

function patchHistory(): void {
  const target = window as Window & {
    __ecOrderHistoryPatched?: boolean;
  };

  if (target.__ecOrderHistoryPatched) {
    return;
  }

  target.__ecOrderHistoryPatched = true;

  const { pushState, replaceState } = window.history;

  window.history.pushState = function pushStatePatched(...args) {
    const result = pushState.apply(this, args);
    window.setTimeout(dispatchRouteChange, 0);
    return result;
  };

  window.history.replaceState = function replaceStatePatched(...args) {
    const result = replaceState.apply(this, args);
    window.setTimeout(dispatchRouteChange, 0);
    return result;
  };

  window.addEventListener('popstate', dispatchRouteChange);
}

function startObservers(): void {
  chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    if (!isContentRefreshPageCaptureMessage(message)) {
      return false;
    }

    void refreshCurrentPageCapture(message.payload.showAlert !== false)
      .then((result) => {
        sendResponse(createSuccessResponse(result));
      })
      .catch((error) => {
        sendResponse(
          createErrorResponse(
            'MANUAL_REFRESH_FAILED',
            error instanceof Error ? error.message : '手動刷新抓取失敗。',
          ),
        );
      });

    return true;
  });

  window.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== window || !isBridgeNetworkPayload(event.data)) {
      return;
    }

    if (
      activeBridgeMatchers.length === 0 ||
      !activeBridgeMatchers.some((matcher) => event.data.payload.url.includes(matcher))
    ) {
      return;
    }

    void handleNetworkCapture(event.data.payload);
  });

  const observer = new MutationObserver(() => {
    scheduleScan('mutation');
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  patchHistory();
  void ensureNetworkBridge();
  window.addEventListener('load', () => scheduleScan('load'), { once: true });
  scheduleScan('init');
}

function bootstrap(): void {
  if (started) {
    return;
  }

  started = true;
  startObservers();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
