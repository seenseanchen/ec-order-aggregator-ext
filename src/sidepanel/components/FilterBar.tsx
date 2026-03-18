import type { PurchaseSort, PurchaseStatus } from '../../shared/models/purchase';
import type { ThemeMode } from '../store/ui-store';

type FilterBarProps = {
  sortBy: PurchaseSort;
  statusFilter: PurchaseStatus | 'all';
  theme: ThemeMode;
  onSortChange: (sortBy: PurchaseSort) => void;
  onStatusChange: (status: PurchaseStatus | 'all') => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
};

export function FilterBar({
  sortBy,
  statusFilter,
  theme,
  onSortChange,
  onStatusChange,
  onToggleTheme,
  onRefresh,
}: FilterBarProps) {
  return (
    <section className="panel-block filter-block">
      <div className="filter-grid">
        <label className="select-field">
          <span>排序</span>
          <select value={sortBy} onChange={(event) => onSortChange(event.target.value as PurchaseSort)}>
            <option value="purchaseDateDesc">最新訂單</option>
            <option value="purchaseDateAsc">最早訂單</option>
            <option value="totalAmountDesc">金額高到低</option>
            <option value="totalAmountAsc">金額低到高</option>
          </select>
        </label>

        <label className="select-field">
          <span>狀態</span>
          <select
            value={statusFilter}
            onChange={(event) => onStatusChange(event.target.value as PurchaseStatus | 'all')}
          >
            <option value="all">全部</option>
            <option value="completed">已完成</option>
            <option value="returned">已退貨</option>
          </select>
        </label>
      </div>

      <div className="filter-actions">
        <button className="secondary-button" type="button" onClick={onRefresh}>
          重新整理
        </button>
        <button className="secondary-button" type="button" onClick={onToggleTheme}>
          {theme === 'dark' ? '切回亮色' : '切到暗色'}
        </button>
      </div>
    </section>
  );
}

