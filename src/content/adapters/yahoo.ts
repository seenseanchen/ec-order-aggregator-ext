import { createHeuristicAdapter } from './common';

export const yahooAdapter = createHeuristicAdapter({
  platform: 'yahoo',
  hosts: ['yahoo.com.tw'],
  success: {
    urlHints: ['order', 'checkout', 'cart'],
    textSignals: ['訂單完成', '訂購成功', '感謝您的購買', '訂單編號'],
    containerSelectors: ['section', 'article', 'li', '[class*="order"]', '[class*="item"]'],
    minContainerCount: 1,
  },
  history: {
    urlHints: ['order', 'purchase', 'member'],
    textSignals: ['訂單查詢', '購買清單', '歷史訂單', '訂單詳情'],
    containerSelectors: ['section', 'article', 'li', '[class*="order"]', '[class*="list"]'],
    minContainerCount: 2,
  },
  orderSelectors: ['section', 'article', 'li', '[class*="order"]', '[class*="item"]'],
  productSelectors: ['[class*="product"] a', '[class*="item"] a', 'h1', 'h2', 'h3'],
  productLinkSelectors: ['a[href*="tw.buy.yahoo.com"]', 'a[href*="/gdsale/"]', 'a[href*="/product/"]'],
  imageSelectors: ['img'],
});
