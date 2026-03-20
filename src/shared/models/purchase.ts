export type PurchasePlatform = 'pchome' | 'momo' | 'shopee' | 'yahoo';

export type PurchaseStatus = 'completed' | 'returned';
export type PurchaseVisibilityFilter = 'visible' | 'hidden' | 'all';

export type PurchaseRecord = {
  id: string;
  platform: PurchasePlatform;
  orderId?: string;
  productName: string;
  productUrl?: string;
  imageUrl?: string;
  price: number;
  quantity: number;
  totalAmount: number;
  purchaseDate: string;
  shopName?: string;
  address?: string;
  status: PurchaseStatus;
  isHidden?: boolean;
  hiddenAt?: string;
  raw?: Record<string, unknown>;
};

export type ExtractedPurchaseRecord = Omit<PurchaseRecord, 'id'> & {
  id?: string;
};

export type OrderPageKind = 'success' | 'history';

export type PurchaseSort =
  | 'purchaseDateDesc'
  | 'purchaseDateAsc'
  | 'totalAmountDesc'
  | 'totalAmountAsc';

export type PurchaseListQuery = {
  search?: string;
  status?: PurchaseStatus | 'all';
  platforms?: PurchasePlatform[];
  dateFrom?: string;
  dateTo?: string;
  visibility?: PurchaseVisibilityFilter;
  sortBy?: PurchaseSort;
};
