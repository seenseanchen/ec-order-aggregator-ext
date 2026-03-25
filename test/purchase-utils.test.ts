import { describe, expect, it } from 'vitest';

import type { PurchaseRecord } from '../src/shared/models/purchase';
import {
  buildPurchaseId,
  buildPurchaseRecord,
  matchesPurchaseQuery,
  normalizePurchaseDate,
} from '../src/shared/utils/purchase';

describe('purchase utilities', () => {
  it('normalizes ROC calendar dates into Gregorian format', () => {
    expect(normalizePurchaseDate('115/03/18 08:05')).toBe('2026-03-18T08:05:00');
    expect(normalizePurchaseDate('2026-03-18')).toBe('2026-03-18');
  });

  it('uses order id plus line item key as deterministic storage id when available', async () => {
    await expect(
      buildPurchaseId({
        platform: 'momo',
        orderId: 'MO20260318008',
        productName: 'BRITA 濾水壺濾芯 6 入',
        price: 1680,
        quantity: 1,
        totalAmount: 1680,
        purchaseDate: '2026-03-14',
        status: 'completed',
        raw: {
          lineItemKey: 'brita-filter-1',
        },
      }),
    ).resolves.toBe('momo:MO20260318008:brita-filter-1');
  });

  it('maps explicit refund text to returned while preserving normalized numbers', async () => {
    await expect(
      buildPurchaseRecord({
        platform: 'shopee',
        productName: '  無線 充電 支架 ',
        price: 850.4,
        quantity: 1,
        totalAmount: 850.4,
        purchaseDate: '115/03/11 09:30',
        status: 'completed',
        raw: {
          statusText: '已退款',
        },
      }),
    ).resolves.toMatchObject({
      platform: 'shopee',
      productName: '無線 充電 支架',
      price: 850,
      totalAmount: 850,
      purchaseDate: '2026-03-11T09:30:00',
      status: 'returned',
    });
  });

  it('drops unsafe or cross-platform urls before persisting a record', async () => {
    await expect(
      buildPurchaseRecord({
        platform: 'shopee',
        productName: '安全測試商品',
        productUrl: 'javascript:alert(1)',
        imageUrl: 'https://evil.example/track.png',
        price: 99,
        quantity: 1,
        totalAmount: 99,
        purchaseDate: '2026-03-11',
        status: 'completed',
      }),
    ).resolves.toMatchObject({
      platform: 'shopee',
      productUrl: undefined,
      imageUrl: undefined,
    });
  });

  it('keeps supported platform cdn image urls', async () => {
    await expect(
      buildPurchaseRecord({
        platform: 'pchome',
        productName: 'PChome 圖片測試',
        imageUrl: 'https://cs.ecimg.tw/items/DGCF39A900AY4VY/000007_1615531944.jpg',
        price: 100,
        quantity: 1,
        totalAmount: 100,
        purchaseDate: '2026-03-11',
        status: 'completed',
      }),
    ).resolves.toMatchObject({
      platform: 'pchome',
      imageUrl: 'https://cs.ecimg.tw/items/DGCF39A900AY4VY/000007_1615531944.jpg',
    });
  });

  it('hides hidden records from the default visible list', () => {
    const record: PurchaseRecord = {
      id: 'yahoo:1',
      platform: 'yahoo',
      productName: '藍牙耳機',
      price: 1990,
      quantity: 1,
      totalAmount: 1990,
      purchaseDate: '2026-03-11',
      status: 'completed',
      isHidden: true,
    };

    expect(matchesPurchaseQuery(record, {})).toBe(false);
    expect(matchesPurchaseQuery(record, { visibility: 'hidden' })).toBe(true);
    expect(matchesPurchaseQuery(record, { visibility: 'all' })).toBe(true);
  });

  it('filters purchases by platform and purchase date range', () => {
    const record: PurchaseRecord = {
      id: 'momo:1',
      platform: 'momo',
      productName: '空氣清淨機濾網',
      price: 890,
      quantity: 1,
      totalAmount: 890,
      purchaseDate: '2026-03-14T08:30:00',
      status: 'completed',
    };

    expect(matchesPurchaseQuery(record, { platforms: ['momo'] })).toBe(true);
    expect(matchesPurchaseQuery(record, { platforms: ['yahoo'] })).toBe(false);
    expect(matchesPurchaseQuery(record, { dateFrom: '2026-03-14', dateTo: '2026-03-14' })).toBe(true);
    expect(matchesPurchaseQuery(record, { dateFrom: '2026-03-15' })).toBe(false);
    expect(matchesPurchaseQuery(record, { dateTo: '2026-03-13' })).toBe(false);
  });
});
