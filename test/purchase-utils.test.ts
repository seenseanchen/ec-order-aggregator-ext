import { describe, expect, it } from 'vitest';

import { buildPurchaseId, buildPurchaseRecord, normalizePurchaseDate } from '../src/shared/utils/purchase';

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
});
