import type {
  ContentInstallNetworkBridgeResult,
  OrdersUpsertResult,
} from '../shared/messaging/contracts';
import type {
  ExtractedPurchaseRecord,
  OrderPageKind,
  PurchasePlatform,
} from '../shared/models/purchase';
import { expectSuccess } from '../shared/messaging/runtime';
import type { NetworkCapturePayload } from './adapters/types';
import { getAdapterForUrl } from './adapters';

let started = false;
let lastUrl = window.location.href;
let scanTimer: number | undefined;
const bridgeMessageSource = 'ec-order-aggregator';
const bridgeMessageType = 'network-response';
const syncSignatureSet = new Set<string>();
const syncSignatureQueue: string[] = [];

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

  return candidate.source === bridgeMessageSource && candidate.type === bridgeMessageType && !!candidate.payload;
}

async function ensureNetworkBridge(): Promise<void> {
  const adapter = getAdapterForUrl(window.location.href);
  if (!adapter?.networkMatchers?.length) {
    return;
  }

  try {
    await expectSuccess<ContentInstallNetworkBridgeResult>({
      type: 'content.installNetworkBridge',
      payload: {
        matchers: adapter.networkMatchers,
      },
    });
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
}): Promise<void> {
  const signature = `${args.platform}:${buildSignature(args.pageKind, args.url, args.records)}`;

  if (!rememberSignature(signature)) {
    return;
  }

  try {
    await expectSuccess<OrdersUpsertResult>(
      buildUpsertMessage({
        platform: args.platform,
        pageKind: args.pageKind,
        url: args.url,
        records: args.records,
      }),
    );
  } catch (error) {
    forgetSignature(signature);
    console.warn(`[EC Order Aggregator] Failed to sync extracted records after ${args.reason}.`, error);
  }
}

async function scanPage(reason: string): Promise<void> {
  const adapter = getAdapterForUrl(window.location.href);
  if (!adapter) {
    return;
  }

  const url = new URL(window.location.href);
  const pageKind = adapter.isOrderSuccessPage(document, url)
    ? 'success'
    : adapter.isOrderHistoryPage(document, url)
      ? 'history'
      : null;

  if (!pageKind) {
    return;
  }

  const records = adapter.extract(document, pageKind, url);
  if (records.length === 0) {
    return;
  }

  await syncRecords({
    platform: adapter.platform,
    pageKind,
    url: window.location.href,
    records,
    reason,
  });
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
  window.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== window || !isBridgeNetworkPayload(event.data)) {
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
