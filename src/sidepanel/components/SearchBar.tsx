type SearchBarProps = {
  value: string;
  total: number;
  loading: boolean;
  onChange: (value: string) => void;
};

export function SearchBar({ value, total, loading, onChange }: SearchBarProps) {
  return (
    <section className="panel-block search-block">
      <label className="search-label" htmlFor="purchase-search">
        搜尋訂單
      </label>
      <div className="search-input-shell">
        <input
          id="purchase-search"
          className="search-input"
          type="search"
          placeholder="商品、訂單編號、平台、店家"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      <div className="search-meta">
        <span>{loading ? '更新中...' : `共 ${total} 筆`}</span>
      </div>
    </section>
  );
}

