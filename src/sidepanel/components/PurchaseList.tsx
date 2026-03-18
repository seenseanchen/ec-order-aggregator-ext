import type { PurchaseRecord } from '../../shared/models/purchase';
import { PurchaseCard } from './PurchaseCard';

type PurchaseListProps = {
  records: PurchaseRecord[];
  loading: boolean;
};

export function PurchaseList({ records, loading }: PurchaseListProps) {
  if (!loading && records.length === 0) {
    return (
      <section className="empty-state">
        <p>目前還沒有可顯示的訂單。</p>
        <p>請打開支援的訂單完成頁或歷史訂單頁，extension 會自動嘗試同步。</p>
      </section>
    );
  }

  return (
    <section className="purchase-list">
      {records.map((record) => (
        <PurchaseCard key={record.id} record={record} />
      ))}
    </section>
  );
}

