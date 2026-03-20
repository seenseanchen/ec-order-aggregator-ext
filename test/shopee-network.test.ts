import { describe, expect, it } from 'vitest';

import { extractShopeeRecordsFromNetwork, shopeeAdapter } from '../src/content/adapters/shopee';

describe('shopee network collection', () => {
  it('maps order list api payload into purchase records', () => {
    const payload = {
      url: 'https://shopee.tw/api/v4/order/get_all_order_and_checkout_list?_oft=16&limit=5&offset=0',
      method: 'GET',
      response: {
        error: 0,
        error_msg: '',
        new_data: {
          order_or_checkout_data: [
            {
              order_list_detail: {
                status: {
                  status_label: {
                    text: 'label_order_completed',
                    tl: false,
                  },
                  header_text: {
                    text: 'order_status_text_completed_thank_you_shopping',
                    tl: false,
                  },
                  list_view_status_label: {
                    text: 'label_completed',
                    tl: false,
                  },
                },
                shipping: {
                  tracking_info: {
                    ctime: 1756475648,
                    description: '買家取件成功',
                  },
                },
                info_card: {
                  order_id: 210036190279430,
                  product_count: 1,
                  subtotal: 54800000,
                  final_total: 54800000,
                  order_list_cards: [
                    {
                      order_id: 210036190279430,
                      shop_info: {
                        shop_id: 2773775,
                        shop_name: '野趣小品盆栽園',
                        username: 'graceshu',
                      },
                      product_info: {
                        total_num_items: 1,
                        item_groups: [
                          {
                            items: [
                              {
                                item_id: 14603841096,
                                model_id: 184211799941,
                                shop_id: 2773775,
                                name: '《野趣小品盆栽》石化檜·迷你盆栽·豆盆栽',
                                model_name: 'B',
                                image: 'tw-11134207-7rbkd-m905grjlgrk55e',
                                amount: 1,
                                status: 1,
                                item_price: 52000000,
                                order_price: 52000000,
                                snapshot_id: 79729368148,
                              },
                            ],
                          },
                        ],
                      },
                    },
                  ],
                },
                list_type: 3,
              },
            },
            {
              order_list_detail: {
                status: {
                  status_label: {
                    text: 'label_order_completed',
                    tl: false,
                  },
                  header_text: {
                    text: 'order_status_text_completed_thank_you_shopping',
                    tl: false,
                  },
                  list_view_status_label: {
                    text: 'label_completed',
                    tl: false,
                  },
                },
                shipping: {
                  tracking_info: {
                    ctime: 1755861232,
                    description: '買家取件成功',
                  },
                },
                info_card: {
                  order_id: 209396268278393,
                  product_count: 9,
                  subtotal: 9800000,
                  final_total: 9800000,
                  order_list_cards: [
                    {
                      order_id: 209396268278393,
                      shop_info: {
                        shop_id: 50662979,
                        shop_name: '蝦皮直營 _ 生活超市 - 最快當日到',
                        username: 'shopee_choice_hl',
                      },
                      product_info: {
                        total_num_items: 1,
                        item_groups: [
                          {
                            items: [
                              {
                                item_id: 27755427426,
                                model_id: 187654715099,
                                shop_id: 50662979,
                                name: '【蝦皮直營特選】舒主金 加蓋純水濕紙巾(80抽/包)',
                                model_name: '純水濕紙巾',
                                image: 'sg-11134301-7rdxi-lxhqoe5nvjq7cb',
                                amount: 9,
                                status: 1,
                                item_price: 2200000,
                                price_before_discount: 6000000,
                                order_price: 2200000,
                                snapshot_id: 63248088918,
                              },
                            ],
                          },
                        ],
                      },
                    },
                  ],
                },
                list_type: 3,
              },
            },
            {
              order_list_detail: {
                status: {
                  status_label: {
                    text: 'label_order_completed',
                    tl: false,
                  },
                  header_text: {
                    text: 'order_status_text_completed_thank_you_shopping',
                    tl: false,
                  },
                  list_view_status_label: {
                    text: 'label_completed',
                    tl: false,
                  },
                },
                shipping: {
                  tracking_info: {
                    ctime: 1755751795,
                    description: '買家取件成功',
                  },
                },
                info_card: {
                  order_id: 209041466244007,
                  product_count: 2,
                  subtotal: 53300000,
                  final_total: 53300000,
                  order_list_cards: [
                    {
                      order_id: 209041466244007,
                      shop_info: {
                        shop_id: 283305925,
                        shop_name: '瑪菲斯購物 汽車香氛 車用香氛 Gonesh Johnsblend 快充線',
                        username: 'mavis_0925',
                      },
                      product_info: {
                        total_num_items: 2,
                        item_groups: [
                          {
                            items: [
                              {
                                item_id: 15132807353,
                                model_id: 285182493158,
                                shop_id: 283305925,
                                name: 'Xundd 訊迪 甲殼立架式防摔殼 ipad mini6 保護殼 ipad pro 11 Air 5',
                                model_name: '亮面玻璃保護貼,iPad(A16) 11吋 2025',
                                image: '9c5f10519aaa8c6dd2ebd919934dd0d0',
                                amount: 1,
                                status: 1,
                                item_price: 23000000,
                                order_price: 23000000,
                                snapshot_id: 63703721458,
                              },
                            ],
                          },
                          {
                            items: [
                              {
                                item_id: 15132807353,
                                model_id: 285182493159,
                                shop_id: 283305925,
                                name: 'Xundd 訊迪 甲殼立架式防摔殼 ipad mini6 保護殼 ipad pro 11 Air 5',
                                model_name: '黑色,iPad(A16) 11吋 2025',
                                image: '83b6471f6b042a46d631f52f44505a31',
                                amount: 1,
                                status: 1,
                                item_price: 32000000,
                                order_price: 32000000,
                                snapshot_id: 63703721458,
                              },
                            ],
                          },
                        ],
                      },
                    },
                  ],
                },
                list_type: 3,
              },
            },
            {
              order_list_detail: {
                status: {
                  status_label: {
                    text: 'label_order_refunded',
                    tl: false,
                  },
                  header_text: {
                    text: 'order_status_text_refund_completed',
                    tl: false,
                  },
                  list_view_status_label: {
                    text: 'label_refunded',
                    tl: false,
                  },
                },
                shipping: {
                  tracking_info: {
                    ctime: 1751372291,
                    description: '退款完成',
                  },
                },
                info_card: {
                  order_id: 204638535296495,
                  product_count: 1,
                  subtotal: 44500000,
                  final_total: 44500000,
                  order_list_cards: [
                    {
                      order_id: 204638535296495,
                      shop_info: {
                        shop_id: 39433478,
                        shop_name: 'falinlin',
                        username: 'falinliu',
                      },
                      product_info: {
                        total_num_items: 1,
                        item_groups: [
                          {
                            items: [
                              {
                                item_id: 5508002305,
                                model_id: 12857481289,
                                shop_id: 39433478,
                                name: '新款 GPS訊號放大器 強波器 衛星導航轉發器 GPS天線 接收器 贈車充 升級6M線',
                                model_name: '放大器+電壓顯示4孔車充',
                                image: 'tw-11134207-7qukx-lil5ooyvh6es0d',
                                amount: 1,
                                status: 1,
                                item_price: 40000000,
                                order_price: 40000000,
                                snapshot_id: 59550041417,
                              },
                            ],
                          },
                        ],
                      },
                    },
                  ],
                },
                list_type: 3,
              },
            },
          ],
        },
      },
    };

    const records = extractShopeeRecordsFromNetwork(payload);

    expect(records).toHaveLength(5);
    expect(records[0]).toMatchObject({
      platform: 'shopee',
      orderId: '210036190279430',
      productName: '《野趣小品盆栽》石化檜·迷你盆栽·豆盆栽 B',
      price: 520,
      quantity: 1,
      totalAmount: 520,
      purchaseDate: '2025-08-29 21:54:08',
      shopName: '野趣小品盆栽園',
      status: 'completed',
      productUrl: 'https://shopee.tw/product/2773775/14603841096',
      imageUrl: 'https://cf.shopee.tw/file/tw-11134207-7rbkd-m905grjlgrk55e',
    });
    expect(records[1]).toMatchObject({
      orderId: '209396268278393',
      productName: '【蝦皮直營特選】舒主金 加蓋純水濕紙巾(80抽/包)',
      price: 22,
      quantity: 9,
      totalAmount: 198,
    });
    expect(records[2]?.productName).toBe(
      'Xundd 訊迪 甲殼立架式防摔殼 ipad mini6 保護殼 ipad pro 11 Air 5 亮面玻璃保護貼,iPad(A16) 11吋 2025',
    );
    expect(records[3]?.productName).toBe(
      'Xundd 訊迪 甲殼立架式防摔殼 ipad mini6 保護殼 ipad pro 11 Air 5 黑色,iPad(A16) 11吋 2025',
    );
    expect(records[4]?.status).toBe('returned');
  });

  it('exposes network matcher and produces history records from network response handler', async () => {
    expect(shopeeAdapter.networkMatchers).toContain('shopee.tw/api/v4/order/get_all_order_and_checkout_list');

    const result = await shopeeAdapter.handleNetworkResponse?.(
      {
        url: 'https://shopee.tw/api/v4/order/get_all_order_and_checkout_list?_oft=16&limit=5&offset=0',
        method: 'GET',
        response: {
          error: 0,
          new_data: {
            order_or_checkout_data: [
              {
                order_list_detail: {
                  status: {
                    status_label: {
                      text: 'label_order_completed',
                    },
                    header_text: {
                      text: 'order_status_text_completed_thank_you_shopping',
                    },
                    list_view_status_label: {
                      text: 'label_completed',
                    },
                  },
                  shipping: {
                    tracking_info: {
                      ctime: 1756475648,
                      description: '買家取件成功',
                    },
                  },
                  info_card: {
                    order_id: 210036190279430,
                    order_list_cards: [
                      {
                        order_id: 210036190279430,
                        shop_info: {
                          shop_id: 2773775,
                          shop_name: '野趣小品盆栽園',
                        },
                        product_info: {
                          item_groups: [
                            {
                              items: [
                                {
                                  item_id: 14603841096,
                                  model_id: 184211799941,
                                  shop_id: 2773775,
                                  name: '《野趣小品盆栽》石化檜·迷你盆栽·豆盆栽',
                                  model_name: 'B',
                                  amount: 1,
                                  order_price: 52000000,
                                  image: 'tw-11134207-7rbkd-m905grjlgrk55e',
                                },
                              ],
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
              },
            ],
          },
        },
      },
      {
        document: new DOMParser().parseFromString('<main></main>', 'text/html'),
        url: new URL('https://shopee.tw/user/purchase/'),
      },
    );

    expect(result).toMatchObject({
      pageKind: 'history',
    });
    expect(result?.records).toHaveLength(1);
    expect(result?.records[0]?.productName).toBe('《野趣小品盆栽》石化檜·迷你盆栽·豆盆栽 B');
  });
});
