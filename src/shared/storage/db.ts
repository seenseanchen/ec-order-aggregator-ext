import Dexie, { type Table } from 'dexie';

import type { PurchaseRecord } from '../models/purchase';

class OrdersDatabase extends Dexie {
  purchases!: Table<PurchaseRecord, string>;

  constructor() {
    super('orders');

    this.version(1).stores({
      purchases: '&id, platform, purchaseDate, totalAmount, status, productName, orderId',
    });

    this.version(2).stores({
      purchases: '&id, platform, purchaseDate, totalAmount, status, productName, orderId, isHidden, hiddenAt',
    });
  }
}

export const db = new OrdersDatabase();
