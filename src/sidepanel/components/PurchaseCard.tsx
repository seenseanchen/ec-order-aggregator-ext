import type { PurchaseRecord } from '../../shared/models/purchase';

const currencyFormatter = new Intl.NumberFormat('zh-TW', {
  style: 'currency',
  currency: 'TWD',
  maximumFractionDigits: 0,
});

const platformLabels: Record<PurchaseRecord['platform'], string> = {
  pchome: 'PChome',
  momo: 'momo',
  shopee: '蝦皮',
  yahoo: 'Yahoo',
};

type PurchaseCardProps = {
  record: PurchaseRecord;
  selected: boolean;
  onToggleSelected: (id: string) => void;
};

export function PurchaseCard({ record, selected, onToggleSelected }: PurchaseCardProps) {
  const productName = record.productName || '未命名商品';
  const price = currencyFormatter.format(record.price);
  const totalAmount = currencyFormatter.format(record.totalAmount);
  const visual = record.imageUrl ? (
    <img
      className="purchase-image"
      src={record.imageUrl}
      alt={productName}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
    />
  ) : (
    <div className="purchase-image purchase-image-fallback">{platformLabels[record.platform]}</div>
  );

  return (
    <article className={`purchase-card platform-${record.platform}`}>
      <div className="purchase-card-top">
        <label className="selection-toggle">
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelected(record.id)}
          />
          <span>選取</span>
        </label>

        <div className="purchase-card-chips">
          <span className="platform-chip">{platformLabels[record.platform]}</span>
          <span className={`status-chip status-${record.status}`}>
            {record.status === 'returned' ? '已退貨' : '已完成'}
          </span>
          {record.isHidden ? <span className="status-chip status-hidden">已隱藏</span> : null}
        </div>
      </div>

      <div className="purchase-card-body">
        {visual}

        <div className="purchase-copy">
          {record.productUrl ? (
            <a className="purchase-title" href={record.productUrl} target="_blank" rel="noreferrer">
              {productName}
            </a>
          ) : (
            <h2 className="purchase-title">{productName}</h2>
          )}

          <div className="purchase-meta">
            <span>{record.purchaseDate}</span>
            {record.orderId ? <span>訂單 {record.orderId}</span> : null}
            {record.shopName ? <span>{record.shopName}</span> : null}
          </div>

          <div className="purchase-values">
            <div>
              <span className="metric-label">單價</span>
              <strong>{price}</strong>
            </div>
            <div>
              <span className="metric-label">數量</span>
              <strong>{record.quantity}</strong>
            </div>
            <div>
              <span className="metric-label">總額</span>
              <strong>{totalAmount}</strong>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
