import { describe, expect, it } from 'vitest';

import { momoAdapter } from '../src/content/adapters/momo';
import { pchomeAdapter } from '../src/content/adapters/pchome';
import { shopeeAdapter } from '../src/content/adapters/shopee';
import { yahooAdapter } from '../src/content/adapters/yahoo';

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

  it('extracts Yahoo history page records from text-anchored layout', () => {
    const url = new URL('https://tw.buy.yahoo.com/member/order-list');
    const document = createDocument(`
      <main>
        <h1>歷史訂單</h1>
        <p>購買清單</p>
        <ul class="order-list">
          <li class="order-item">
            <a href="/gdsale/demo-1">Dyson Supersonic 吹風機</a>
            <div>訂單編號：YA20260318011</div>
            <div>訂購日期：2026-03-12</div>
            <div>售價：12,900</div>
            <div>件數：1</div>
            <div>合計：12,900</div>
          </li>
          <li class="order-item">
            <a href="/gdsale/demo-2">HARIO 冷泡咖啡壺</a>
            <div>訂單編號：YA20260318012</div>
            <div>訂購日期：2026-03-10</div>
            <div>售價：1,280</div>
            <div>件數：1</div>
            <div>合計：1,280</div>
          </li>
        </ul>
      </main>
    `);

    expect(yahooAdapter.isOrderHistoryPage(document, url)).toBe(true);

    const records = yahooAdapter.extract(document, 'history', url);

    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      platform: 'yahoo',
      orderId: 'YA20260318011',
      productName: 'Dyson Supersonic 吹風機',
      totalAmount: 12900,
    });
    expect(records[0]?.productUrl).toBe('https://tw.buy.yahoo.com/gdsale/demo-1');
  });

  it('extracts Yahoo history page records from embedded isoredux order data', () => {
    const url = new URL(
      'https://tw.buy.yahoo.com/myaccount/orderlist?orderfilter_keyword=&orderfilter_orderid=&orderfilter_page=1&orderfilter_zh=0',
    );
    const embeddedState = {
      order: {
        orderList: {
          orders: [
            {
              orderGroupId: 'YA20260318021',
              createdTs: '2026-03-18 09:15:00+08:00',
              status: 'SHIPPED',
              paymentMethodName: '信用卡一次付清',
              shippingMethodNote: '宅配',
              store: {
                title: 'Yahoo購物中心',
              },
              orderLines: [
                {
                  id: 'line-1',
                  type: 'PRODUCT',
                  status: 'SHIPPED',
                  orderLineItems: [
                    {
                      title: 'SHISEIDO 資生堂 超聚光活膚粉底精華 5ML x 2',
                      variantName: 'OC10',
                      quantity: 1,
                      unitPrice: 299,
                      totalPrice: 299,
                      product: {
                        id: '100000001',
                        url: '/gdsale/shiseido-demo',
                        images: [
                          {
                            url: 'https://img.example.com/shiseido.jpg',
                          },
                        ],
                      },
                    },
                  ],
                },
                {
                  id: 'line-2',
                  type: 'PRODUCT',
                  status: 'REFUNDED',
                  statusText: '已退款',
                  orderLineItems: [
                    {
                      title: 'Brita 濾芯 3 入',
                      quantity: 2,
                      unitPrice: 450,
                      totalPrice: 900,
                      product: {
                        id: '100000002',
                      },
                    },
                  ],
                },
                {
                  id: 'line-3',
                  type: 'GIFT',
                  status: 'SHIPPED',
                  orderLineItems: [
                    {
                      title: '滿額贈品',
                      quantity: 1,
                      unitPrice: 0,
                      totalPrice: 0,
                    },
                  ],
                },
                {
                  id: 'line-4',
                  type: 'PRODUCT',
                  status: 'CANCELED',
                  orderLineItems: [
                    {
                      title: '已取消商品',
                      quantity: 0,
                      unitPrice: 500,
                      totalPrice: 0,
                    },
                  ],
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
        <body>
          <main>
            <h1>訂單查詢</h1>
          </main>
          <script id="isoredux-data" type="mime/invalid">${JSON.stringify(embeddedState)}</script>
        </body>
      </html>
    `);

    expect(yahooAdapter.match(url.toString())).toBe(true);
    expect(yahooAdapter.isOrderHistoryPage(document, url)).toBe(true);

    const records = yahooAdapter.extract(document, 'history', url);

    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      platform: 'yahoo',
      orderId: 'YA20260318021',
      productName: 'SHISEIDO 資生堂 超聚光活膚粉底精華 5ML x 2',
      price: 299,
      quantity: 1,
      totalAmount: 299,
      purchaseDate: '2026-03-18 09:15:00',
      shopName: 'Yahoo購物中心',
      status: 'completed',
    });
    expect(records[0]?.productUrl).toBe('https://tw.buy.yahoo.com/gdsale/shiseido-demo');
    expect(records[1]?.status).toBe('returned');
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
});
