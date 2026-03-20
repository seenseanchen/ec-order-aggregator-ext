import type {
  PurchasePlatform,
  PurchaseSort,
  PurchaseStatus,
  PurchaseVisibilityFilter,
} from '../../shared/models/purchase';
import type { ThemeMode } from '../store/ui-store';

const platformLabels: Record<PurchasePlatform, string> = {
  pchome: 'PChome',
  momo: 'momo',
  shopee: '蝦皮',
  yahoo: 'Yahoo',
};

type FilterBarProps = {
  sortBy: PurchaseSort;
  statusFilter: PurchaseStatus | 'all';
  platformFilter: PurchasePlatform[];
  dateFrom: string;
  dateTo: string;
  visibilityFilter: Exclude<PurchaseVisibilityFilter, 'all'>;
  theme: ThemeMode;
  manualRefreshLoading: boolean;
  onSortChange: (sortBy: PurchaseSort) => void;
  onStatusChange: (status: PurchaseStatus | 'all') => void;
  onTogglePlatform: (platform: PurchasePlatform) => void;
  onDateFromChange: (dateFrom: string) => void;
  onDateToChange: (dateTo: string) => void;
  onVisibilityChange: (visibilityFilter: Exclude<PurchaseVisibilityFilter, 'all'>) => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
  onManualRefresh: () => void;
};

export function FilterBar({
  sortBy,
  statusFilter,
  platformFilter,
  dateFrom,
  dateTo,
  visibilityFilter,
  theme,
  manualRefreshLoading,
  onSortChange,
  onStatusChange,
  onTogglePlatform,
  onDateFromChange,
  onDateToChange,
  onVisibilityChange,
  onToggleTheme,
  onRefresh,
  onManualRefresh,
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

        <label className="select-field">
          <span>清單模式</span>
          <select
            value={visibilityFilter}
            onChange={(event) => onVisibilityChange(event.target.value as Exclude<PurchaseVisibilityFilter, 'all'>)}
          >
            <option value="visible">一般清單</option>
            <option value="hidden">隱藏清單</option>
          </select>
        </label>
      </div>

      <div className="date-grid">
        <label className="select-field">
          <span>開始日期</span>
          <input
            className="date-input"
            type="date"
            value={dateFrom}
            onChange={(event) => onDateFromChange(event.target.value)}
          />
        </label>

        <label className="select-field">
          <span>結束日期</span>
          <input
            className="date-input"
            type="date"
            value={dateTo}
            onChange={(event) => onDateToChange(event.target.value)}
          />
        </label>
      </div>

      <div className="platform-filter-group">
        {Object.entries(platformLabels).map(([platform, label]) => {
          const selected = platformFilter.includes(platform as PurchasePlatform);

          return (
            <button
              key={platform}
              className={`filter-chip-button${selected ? ' is-selected' : ''}`}
              type="button"
              onClick={() => onTogglePlatform(platform as PurchasePlatform)}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="filter-actions">
        <button className="secondary-button" type="button" onClick={onRefresh}>
          重新整理列表
        </button>
        <button
          className="secondary-button"
          type="button"
          onClick={onManualRefresh}
          disabled={manualRefreshLoading}
        >
          {manualRefreshLoading ? '抓取中...' : '重新抓取當前頁'}
        </button>
        <button className="secondary-button" type="button" onClick={onToggleTheme}>
          {theme === 'dark' ? '切回亮色' : '切到暗色'}
        </button>
      </div>
    </section>
  );
}
