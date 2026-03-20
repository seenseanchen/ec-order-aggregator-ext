import type { PurchaseRecord, PurchaseVisibilityFilter } from '../../shared/models/purchase';
import { PurchaseCard } from './PurchaseCard';

type PurchaseListProps = {
  records: PurchaseRecord[];
  loading: boolean;
  visibilityFilter: Exclude<PurchaseVisibilityFilter, 'all'>;
  selectedIds: string[];
  onToggleSelected: (id: string) => void;
};

export function PurchaseList({ records, loading, visibilityFilter, selectedIds, onToggleSelected }: PurchaseListProps) {
  if (!loading && records.length === 0) {
    return (
      <section className="empty-state">
        <p>{visibilityFilter === 'hidden' ? '隱藏清單目前沒有任何商品。' : '目前還沒有可顯示的訂單。'}</p>
        <p>
          {visibilityFilter === 'hidden'
            ? '你隱藏的商品會集中顯示在這裡。'
            : '請打開支援的訂單完成頁或歷史訂單頁，extension 會自動嘗試同步。'}
        </p>
      </section>
    );
  }

  return (
    <section className="purchase-list">
      {records.map((record) => (
        <PurchaseCard
          key={record.id}
          record={record}
          selected={selectedIds.includes(record.id)}
          onToggleSelected={onToggleSelected}
        />
      ))}
    </section>
  );
}
