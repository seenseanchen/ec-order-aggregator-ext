import { describe, expect, it } from 'vitest';

import {
  collectPurchaseIdsForSelector,
  collectYahooRecordsToDelete,
} from '../src/background/services/purchase-service';
import type { PurchaseRecord } from '../src/shared/models/purchase';

describe('purchase service', () => {
  it('selects all records or a deduplicated subset by id', () => {
    const records: PurchaseRecord[] = [
      {
        id: 'pchome:1',
        platform: 'pchome',
        productName: 'A',
        price: 100,
        quantity: 1,
        totalAmount: 100,
        purchaseDate: '2026-03-01',
        status: 'completed',
      },
      {
        id: 'momo:2',
        platform: 'momo',
        productName: 'B',
        price: 200,
        quantity: 1,
        totalAmount: 200,
        purchaseDate: '2026-03-02',
        status: 'completed',
      },
    ];

    expect(collectPurchaseIdsForSelector(records, { all: true })).toEqual(['pchome:1', 'momo:2']);
    expect(collectPurchaseIdsForSelector(records, { ids: ['momo:2', 'missing', 'momo:2'] })).toEqual(['momo:2']);
  });

  it('drops stale Yahoo heuristic records when ISO Redux data provides authoritative order data', () => {
    const existingRecords: PurchaseRecord[] = [
      {
        id: 'yahoo:248382981:old-noise',
        platform: 'yahoo',
        orderId: '248382981',
        productName: '查看明細明細248382981退貨換貨發票',
        price: 219,
        quantity: 1,
        totalAmount: 219,
        purchaseDate: '2026-03-11',
        status: 'completed',
        raw: {
          sourceSnippet: 'old-dom',
        },
      },
      {
        id: 'yahoo:248370250:old-gift',
        platform: 'yahoo',
        orderId: '248370250',
        productName: '滿額贈Cyberpower 72W充電器RM2603100002403',
        price: 219,
        quantity: 1,
        totalAmount: 219,
        purchaseDate: '2026-03-10',
        status: 'completed',
        raw: {
          sourceSnippet: 'old-dom',
        },
      },
      {
        id: 'yahoo:247993117:rm2601160006400',
        platform: 'yahoo',
        orderId: '247993117',
        productName: 'Ann’S X Sanrio三麗鷗 酷洛米聯名 綁帶真皮 輕量厚底樂福鞋 (附兩種鞋帶)7.5cm-黑',
        price: 2280,
        quantity: 1,
        totalAmount: 1916,
        purchaseDate: '2026-01-16T19:05:56',
        status: 'returned',
        raw: {
          source: 'window.ISO_REDUX_DATA',
        },
      },
    ];
    const nextRecords: PurchaseRecord[] = [
      {
        id: 'yahoo:248382981:rm2603110005952',
        platform: 'yahoo',
        orderId: '248382981',
        productName: 'SHISEIDO 資生堂 超聚光活膚粉底精華 5ML x 2',
        price: 680,
        quantity: 1,
        totalAmount: 219,
        purchaseDate: '2026-03-11T14:34:00',
        status: 'completed',
        raw: {
          source: 'window.ISO_REDUX_DATA',
          pageOrderIds: ['248382981', '248370250', '247993117'],
        },
      },
      {
        id: 'yahoo:247993117:rm2601160006400',
        platform: 'yahoo',
        orderId: '247993117',
        productName: 'Ann’S X Sanrio三麗鷗 酷洛米聯名 綁帶真皮 輕量厚底樂福鞋 (附兩種鞋帶)7.5cm-黑',
        price: 2280,
        quantity: 1,
        totalAmount: 1916,
        purchaseDate: '2026-01-16T19:05:56',
        status: 'returned',
        raw: {
          source: 'window.ISO_REDUX_DATA',
          pageOrderIds: ['248382981', '248370250', '247993117'],
        },
      },
    ];

    expect(collectYahooRecordsToDelete(existingRecords, nextRecords)).toEqual([
      'yahoo:248382981:old-noise',
      'yahoo:248370250:old-gift',
    ]);
  });
});
