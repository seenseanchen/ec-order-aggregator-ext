import type {
  ExtractedPurchaseRecord,
  OrderPageKind,
  PurchasePlatform,
} from '../../shared/models/purchase';

export type NetworkCapturePayload = {
  url: string;
  method: string;
  response: unknown;
};

export type NetworkCaptureResult = {
  pageKind: OrderPageKind;
  records: ExtractedPurchaseRecord[];
} | null;

export interface PlatformAdapter {
  platform: PurchasePlatform;
  match(url: string): boolean;
  isOrderSuccessPage(document: Document, url: URL): boolean;
  isOrderHistoryPage(document: Document, url: URL): boolean;
  shouldInstallNetworkBridge?(url: URL): boolean;
  extract(document: Document, pageKind: OrderPageKind, url: URL): ExtractedPurchaseRecord[];
  networkMatchers?: string[];
  handleNetworkResponse?(
    payload: NetworkCapturePayload,
    context: {
      document: Document;
      url: URL;
    },
  ): NetworkCaptureResult | Promise<NetworkCaptureResult>;
}
