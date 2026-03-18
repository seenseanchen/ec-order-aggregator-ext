import { createHeuristicAdapter } from './common';

export const momoAdapter = createHeuristicAdapter({
  platform: 'momo',
  hosts: ['momo.com.tw'],
  success: {
    urlHints: ['order', 'checkout', 'finish'],
    textSignals: ['訂單完成', '感謝您的訂購', '訂單查詢', '訂單編號'],
    containerSelectors: ['section[class*="order"]', 'article[class*="order"]', 'li[class*="goods"]'],
    minContainerCount: 1,
  },
  history: {
    urlHints: ['order', 'myorder', 'member'],
    textSignals: ['訂單查詢', '我的訂單', '訂單狀態', '歷史訂單'],
    containerSelectors: ['section[class*="order"]', 'article[class*="order"]', 'tr', 'li[class*="order"]'],
    minContainerCount: 2,
  },
  orderSelectors: ['article', 'section', 'li', 'tr', '[class*="order"]'],
  productSelectors: ['[class*="goodsName"]', '[class*="prdName"]', '[class*="product"] a', 'h1', 'h2', 'h3'],
  productLinkSelectors: ['a[href*="goods"]', 'a[href*="Product"]', 'a[href*="product"]'],
  imageSelectors: ['img[src*="momoshop"]', 'img'],
});
