type BulkActionBarProps = {
  selectedCount: number;
  visibleCount: number;
  hiddenListMode: boolean;
  loading: boolean;
  onSelectAllVisible: () => void;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
  onDeleteVisible: () => void;
  onDeleteAll: () => void;
  onHideSelected: () => void;
  onHideVisible: () => void;
  onUnhideSelected: () => void;
  onUnhideVisible: () => void;
};

export function BulkActionBar({
  selectedCount,
  visibleCount,
  hiddenListMode,
  loading,
  onSelectAllVisible,
  onClearSelection,
  onDeleteSelected,
  onDeleteVisible,
  onDeleteAll,
  onHideSelected,
  onHideVisible,
  onUnhideSelected,
  onUnhideVisible,
}: BulkActionBarProps) {
  return (
    <section className="panel-block bulk-block">
      <div className="bulk-summary">
        <span>{hiddenListMode ? '隱藏清單' : '目前清單'} {visibleCount} 筆</span>
        <span>已勾選 {selectedCount} 筆</span>
      </div>

      <div className="bulk-actions">
        <button className="secondary-button" type="button" onClick={onSelectAllVisible} disabled={loading || visibleCount === 0}>
          全選目前清單
        </button>
        <button className="secondary-button" type="button" onClick={onClearSelection} disabled={loading || selectedCount === 0}>
          清除勾選
        </button>

        {hiddenListMode ? (
          <>
            <button
              className="secondary-button"
              type="button"
              onClick={onUnhideSelected}
              disabled={loading || selectedCount === 0}
            >
              取消隱藏勾選
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={onUnhideVisible}
              disabled={loading || visibleCount === 0}
            >
              取消隱藏目前篩選結果
            </button>
          </>
        ) : (
          <>
            <button
              className="secondary-button"
              type="button"
              onClick={onHideSelected}
              disabled={loading || selectedCount === 0}
            >
              隱藏勾選
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={onHideVisible}
              disabled={loading || visibleCount === 0}
            >
              隱藏目前篩選結果
            </button>
          </>
        )}

        <button
          className="secondary-button danger-button"
          type="button"
          onClick={onDeleteSelected}
          disabled={loading || selectedCount === 0}
        >
          刪除勾選
        </button>
        <button
          className="secondary-button danger-button"
          type="button"
          onClick={onDeleteVisible}
          disabled={loading || visibleCount === 0}
        >
          刪除目前篩選結果
        </button>
        <button className="secondary-button danger-button" type="button" onClick={onDeleteAll} disabled={loading}>
          刪除全部資料
        </button>
      </div>
    </section>
  );
}
