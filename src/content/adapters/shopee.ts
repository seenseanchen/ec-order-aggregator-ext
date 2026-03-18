import { createHeuristicAdapter } from './common';

export const shopeeAdapter = createHeuristicAdapter({
  platform: 'shopee',
  hosts: ['shopee.tw'],
  success: {
    urlHints: ['checkout', 'purchase', 'order'],
    textSignals: ['訂單已成立', '感謝您的購買', '訂單編號', '付款成功'],
    containerSelectors: ['section', 'article', 'div[class*="checkout"]', 'div[class*="order"]'],
    minContainerCount: 1,
  },
  history: {
    urlHints: ['purchase', 'order', 'user'],
    textSignals: ['我的購買清單', '全部訂單', '待收貨', '訂單詳情'],
    containerSelectors: ['section', 'article', 'div[class*="order"]', 'div[class*="purchase"]'],
    minContainerCount: 2,
  },
  orderSelectors: ['section', 'article', '[class*="order"]', '[class*="item"]'],
  productSelectors: ['[data-sqe="item-name"]', '[class*="item-name"]', '[class*="product"] a', 'h1', 'h2', 'h3'],
  productLinkSelectors: ['a[href*="/product/"]', 'a[href*="/item/"]', 'a[href*="/product"]'],
  imageSelectors: ['img[src*="cf.shopee"]', 'img'],
});
