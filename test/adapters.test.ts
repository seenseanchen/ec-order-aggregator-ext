import { describe, expect, it } from 'vitest';

import { momoAdapter } from '../src/content/adapters/momo';
import { isPchomeLikelyOrderRoute, pchomeAdapter } from '../src/content/adapters/pchome';
import { isShopeePurchaseHistoryRoute, shopeeAdapter } from '../src/content/adapters/shopee';
import { attachYahooIsoReduxData, yahooAdapter } from '../src/content/adapters/yahoo';

function createDocument(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('platform adapters', () => {
  it('extracts PChome success page records with stable fields', () => {
    const url = new URL('https://24h.pchome.com.tw/prod/order/finish');
    const document = createDocument(`
      <main>
        <section class="order-result">
          <h1>訂單成立</h1>
          <p>感謝您的訂購</p>
          <article class="order-item">
            <a class="prodName" href="/prod/DYAU3R-A900">任天堂 Switch OLED 主機</a>
            <img src="/images/switch.jpg" />
            <div>訂單編號：PC20260318001</div>
            <div>下單日期：2026/03/18 10:12</div>
            <div>單價：$10,280</div>
            <div>數量：1</div>
            <div>總額：$10,280</div>
          </article>
        </section>
      </main>
    `);

    expect(pchomeAdapter.isOrderSuccessPage(document, url)).toBe(true);

    const records = pchomeAdapter.extract(document, 'success', url);

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      platform: 'pchome',
      orderId: 'PC20260318001',
      productName: '任天堂 Switch OLED 主機',
      price: 10280,
      quantity: 1,
      totalAmount: 10280,
      purchaseDate: '2026/03/18 10:12',
      status: 'completed',
    });
    expect(records[0]?.productUrl).toBe('https://24h.pchome.com.tw/prod/DYAU3R-A900');
    expect(records[0]?.imageUrl).toBe('https://24h.pchome.com.tw/images/switch.jpg');
  });

  it('extracts momo history page records and keeps returned status conservative', () => {
    const url = new URL('https://www.momo.com.tw/myorder/list');
    const document = createDocument(`
      <main>
        <h1>我的訂單</h1>
        <p>訂單查詢</p>
        <article class="order-card">
          <div class="goodsName">象印電子鍋 6 人份</div>
          <a href="/goods/G123456">前往商品</a>
          <div>訂單編號：MO20260318007</div>
          <div>訂單日期：2026/03/16</div>
          <div>單價：5,990</div>
          <div>數量：1</div>
          <div>總額：5,990</div>
          <div>狀態：已完成</div>
        </article>
        <article class="order-card">
          <div class="goodsName">BRITA 濾水壺濾芯 6 入</div>
          <a href="/goods/G765432">前往商品</a>
          <div>訂單編號：MO20260318008</div>
          <div>訂單日期：2026/03/14</div>
          <div>單價：1,680</div>
          <div>數量：1</div>
          <div>總額：1,680</div>
          <div>狀態：退款完成</div>
        </article>
      </main>
    `);

    expect(momoAdapter.isOrderHistoryPage(document, url)).toBe(true);

    const records = momoAdapter.extract(document, 'history', url);

    expect(records).toHaveLength(2);
    expect(records[0]?.status).toBe('completed');
    expect(records[1]).toMatchObject({
      platform: 'momo',
      orderId: 'MO20260318008',
      productName: 'BRITA 濾水壺濾芯 6 入',
      status: 'returned',
    });
  });

  it('extracts Shopee history records from SPA-like markup', () => {
    const url = new URL('https://shopee.tw/user/purchase/');
    const document = createDocument(`
      <main>
        <header>我的購買清單</header>
        <div>全部訂單</div>
        <section class="purchase-list">
          <div class="order-card">
            <span data-sqe="item-name">AirPods Pro 2 代保護殼</span>
            <a href="/product/123456/987654">商品頁</a>
            <img src="https://cf.shopee.tw/file/demo" />
            <div>訂單編號：SP20260318003</div>
            <div>訂單時間：2026/03/17 21:08</div>
            <div>單價：$490</div>
            <div>數量：2</div>
            <div>總額：$980</div>
            <div>狀態：待收貨</div>
          </div>
          <div class="order-card">
            <span data-sqe="item-name">無線充電支架</span>
            <a href="/product/123456/123123">商品頁</a>
            <div>訂單編號：SP20260318004</div>
            <div>訂單時間：2026/03/11 09:30</div>
            <div>單價：$850</div>
            <div>數量：1</div>
            <div>總額：$850</div>
            <div>狀態：已退款</div>
          </div>
        </section>
      </main>
    `);

    expect(shopeeAdapter.isOrderHistoryPage(document, url)).toBe(true);

    const records = shopeeAdapter.extract(document, 'history', url);

    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      platform: 'shopee',
      orderId: 'SP20260318003',
      quantity: 2,
      totalAmount: 980,
      status: 'completed',
    });
    expect(records[1]?.status).toBe('returned');
    expect(records[0]?.productUrl).toBe('https://shopee.tw/product/123456/987654');
  });

  it('extracts Yahoo history page records only from attached window.ISO_REDUX_DATA', () => {
    const url = new URL(
      'https://tw.buy.yahoo.com/myaccount/orderlist?orderfilter_keyword=&orderfilter_orderid=&orderfilter_page=1&orderfilter_zh=0',
    );
    const isoReduxData = {
      order: {
        orderList: {
          orders: [
            {
              orderGroupId: '248382981',
              createdTs: '2026-03-11T14:34:00+08:00',
              store: {
                title: '測試店ecshopping20',
              },
              orderLines: [
                {
                  id: 'RM2603110005952',
                  type: 'PRODUCT',
                  status: 'SHIPPED',
                  orderLineItems: {
                    id: 'RS2603110007877',
                    title: 'SHISEIDO 資生堂 超聚光活膚粉底精華 5ML x 2',
                    quantity: 1,
                    totalPrice: '219',
                  },
                  product: {
                    images: [
                      {
                        url: 'https://img.yec.tw/pk/thumbnail/e8aaaf019c665593bd94d86f635b431b655b8291.jpg',
                      },
                    ],
                  },
                },
              ],
            },
            {
              orderGroupId: '248370250',
              createdTs: '2026-03-10T09:45:04+08:00',
              store: {
                title: '測試店ecshopping20',
              },
              orderLines: [
                {
                  id: 'RM2603100002402',
                  type: 'PRODUCT',
                  status: 'CANCELED',
                  orderLineItems: {
                    id: 'RS2603100002990',
                    title: 'BenQ MA270U 27型  4K 最適合MAC外接護眼螢幕(IPS/HDMI/USB-C/HDR400)',
                    quantity: 0,
                    totalPrice: '0',
                  },
                },
                {
                  id: 'RM2603100002403',
                  type: 'GIFT',
                  status: 'CANCELED',
                  orderLineItems: {
                    id: 'RS2603100002991',
                    title: 'Cyberpower 72W充電器',
                    quantity: 0,
                    totalPrice: '0',
                  },
                },
              ],
            },
            {
              orderGroupId: '247993117',
              createdTs: '2026-01-16T19:05:56+08:00',
              store: {
                title: '測試店ecshopping20',
              },
              orderLines: [
                {
                  id: 'RM2601160006400',
                  type: 'PRODUCT',
                  status: 'REFUNDED',
                  orderLineItems: {
                    id: 'RS2601160008517',
                    title: 'Ann’S X Sanrio三麗鷗 酷洛米聯名 綁帶真皮 輕量厚底樂福鞋 (附兩種鞋帶)7.5cm-黑',
                    quantity: 1,
                    totalPrice: '1916',
                  },
                  product: {
                    images: [
                      {
                        url: 'https://img.yec.tw/pk/thumbnail/7ac57ac7b889f31bc9dff2891eb8a22e7ba0dde8.jpg',
                      },
                    ],
                  },
                },
              ],
            },
          ],
        },
      },
    };
    const document = createDocument(`
      <html>
        <head>
          <title>訂單查詢 | Yahoo購物中心</title>
        </head>
        <body><main><h1>訂單查詢</h1></main></body>
      </html>
    `);

    attachYahooIsoReduxData(document, isoReduxData);

    expect(yahooAdapter.match(url.toString())).toBe(true);
    expect(yahooAdapter.isOrderHistoryPage(document, url)).toBe(true);

    const records = yahooAdapter.extract(document, 'history', url);

    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      platform: 'yahoo',
      orderId: '248382981',
      productName: 'SHISEIDO 資生堂 超聚光活膚粉底精華 5ML x 2',
      price: 219,
      quantity: 1,
      totalAmount: 219,
      purchaseDate: '2026-03-11 14:34:00',
      shopName: '測試店ecshopping20',
      status: 'completed',
    });
    expect(records[0]?.imageUrl).toBe(
      'https://img.yec.tw/pk/thumbnail/e8aaaf019c665593bd94d86f635b431b655b8291.jpg',
    );
    expect(records[1]).toMatchObject({
      orderId: '247993117',
      productName: 'Ann’S X Sanrio三麗鷗 酷洛米聯名 綁帶真皮 輕量厚底樂福鞋 (附兩種鞋帶)7.5cm-黑',
      price: 1916,
      totalAmount: 1916,
      status: 'returned',
    });
    expect(records.map((record) => record.orderId)).not.toContain('248370250');
  });

  it('does not treat other Yahoo routes as order history', () => {
    const url = new URL('https://tw.buy.yahoo.com/myaccount/orderdetail?foo=bar');
    const document = createDocument('<main><h1>訂單明細</h1></main>');

    expect(yahooAdapter.match(url.toString())).toBe(false);
    expect(yahooAdapter.isOrderHistoryPage(document, url)).toBe(false);
    expect(yahooAdapter.isOrderSuccessPage(document, url)).toBe(false);
  });

  it('does not misclassify a generic marketing page as order history', () => {
    const url = new URL('https://shopee.tw/some-campaign');
    const document = createDocument(`
      <main>
        <h1>品牌活動專區</h1>
        <p>滿額折扣、人氣熱賣商品推薦</p>
      </main>
    `);

    expect(shopeeAdapter.isOrderHistoryPage(document, url)).toBe(false);
    expect(shopeeAdapter.isOrderSuccessPage(document, url)).toBe(false);
  });

  it('limits network bridge installation to order-like routes', () => {
    expect(isPchomeLikelyOrderRoute(new URL('https://ecvip.pchome.com.tw/web/order/all'))).toBe(true);
    expect(isPchomeLikelyOrderRoute(new URL('https://24h.pchome.com.tw/store/food'))).toBe(false);
    expect(isShopeePurchaseHistoryRoute(new URL('https://shopee.tw/user/purchase/'))).toBe(true);
    expect(isShopeePurchaseHistoryRoute(new URL('https://shopee.tw/mall/'))).toBe(false);
    expect(pchomeAdapter.shouldInstallNetworkBridge?.(new URL('https://ecvip.pchome.com.tw/web/order/all'))).toBe(true);
    expect(shopeeAdapter.shouldInstallNetworkBridge?.(new URL('https://shopee.tw/user/purchase/'))).toBe(true);
  });
});
