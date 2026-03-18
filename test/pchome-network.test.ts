import { describe, expect, it } from 'vitest';

import { extractPchomeRecordsFromNetwork, pchomeAdapter } from '../src/content/adapters/pchome';

describe('pchome network collection', () => {
  it('maps order detail api payload into purchase records', async () => {
    const payload = {
      url: 'https://ecvip.pchome.com.tw/fsapi/order/v1/detail?id=20240415314648',
      method: 'GET',
      response: {
        '20240415314648': {
          Detail: {
            '01': {
              Id: '01',
              ProdId: 'DGCF39-A900AY4VY-000',
              ProdName: 'SHURE MOTIV MV7 Podcast專用 數位動圈式麥克風 (黑) (iOS/Andriod/Mac/PC適用)',
              ProdPrice: 7216,
              SpecName: ' ',
              Qty: 1,
              SubTotal: 7216,
              RefundStatus: 'NotPay',
              Platshop: 'none',
              ImgUrl: '',
              ItemPIc: [
                {
                  PicType: 'tw-wt',
                  PicUrl: 'https://cs.ecimg.tw/items/DGCF39A900AY4VY/000007_1615531944.jpg',
                },
              ],
            },
          },
        },
      },
    };

    const records = extractPchomeRecordsFromNetwork(payload);

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      platform: 'pchome',
      orderId: '20240415314648',
      productName: 'SHURE MOTIV MV7 Podcast專用 數位動圈式麥克風 (黑) (iOS/Andriod/Mac/PC適用)',
      price: 7216,
      quantity: 1,
      totalAmount: 7216,
      purchaseDate: '2024-04-15',
      status: 'completed',
      productUrl: 'https://24h.pchome.com.tw/prod/DGCF39-A900AY4VY',
      imageUrl: 'https://cs.ecimg.tw/items/DGCF39A900AY4VY/000007_1615531944.jpg',
    });
  });

  it('exposes network matcher and produces history records from network response handler', async () => {
    expect(pchomeAdapter.networkMatchers).toContain('ecvip.pchome.com.tw/fsapi/order/v1/detail');

    const result = await pchomeAdapter.handleNetworkResponse?.(
      {
        url: 'https://ecvip.pchome.com.tw/fsapi/order/v1/detail?id=20240415314648',
        method: 'GET',
        response: {
          '20240415314648': {
            Detail: {
              '01': {
                Id: '01',
                ProdId: 'DGCF39-A900AY4VY-000',
                ProdName: 'SHURE MOTIV MV7 Podcast專用 數位動圈式麥克風 (黑) (iOS/Andriod/Mac/PC適用)',
                ProdPrice: 7216,
                Qty: 1,
                SubTotal: 7216,
                RefundStatus: 'NotPay',
              },
            },
          },
        },
      },
      {
        document: new DOMParser().parseFromString('<main></main>', 'text/html'),
        url: new URL('https://ecvip.pchome.com.tw/web/order/all'),
      },
    );

    expect(result).toMatchObject({
      pageKind: 'history',
    });
    expect(result?.records).toHaveLength(1);
  });
});
