import { useDeferredValue, useEffect, useState } from 'react';

import type { OrdersChangedMessage, OrdersListResult } from '../shared/messaging/contracts';
import { expectSuccess } from '../shared/messaging/runtime';
import { FilterBar } from './components/FilterBar';
import { PurchaseList } from './components/PurchaseList';
import { SearchBar } from './components/SearchBar';
import { useUiStore } from './store/ui-store';

const themeStorageKey = 'ec-order-aggregator:theme';

export function App() {
  const {
    theme,
    search,
    statusFilter,
    sortBy,
    records,
    total,
    loading,
    error,
    lastUpdatedAt,
    setTheme,
    setSearch,
    setStatusFilter,
    setSortBy,
    setRecords,
    setLoading,
    setError,
    markUpdated,
  } = useUiStore();
  const deferredSearch = useDeferredValue(search);
  const [themeHydrated, setThemeHydrated] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    chrome.storage.local.get(themeStorageKey, (result) => {
      const storedTheme = result[themeStorageKey];
      if (storedTheme === 'light' || storedTheme === 'dark') {
        setTheme(storedTheme);
      }

      setThemeHydrated(true);
    });
  }, [setTheme]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    if (!themeHydrated) {
      return;
    }

    chrome.storage.local.set({
      [themeStorageKey]: theme,
    });
  }, [theme, themeHydrated]);

  useEffect(() => {
    let cancelled = false;

    async function loadRecords() {
      setLoading(true);
      setError(undefined);

      try {
        const result = await expectSuccess<OrdersListResult>({
          type: 'orders.list',
          payload: {
            query: {
              search: deferredSearch,
              status: statusFilter,
              sortBy,
            },
          },
        });

        if (cancelled) {
          return;
        }

        setRecords(result.records, result.total);
        markUpdated();
      } catch (runtimeError) {
        if (cancelled) {
          return;
        }

        setError(runtimeError instanceof Error ? runtimeError.message : '無法讀取訂單列表。');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadRecords();

    return () => {
      cancelled = true;
    };
  }, [
    deferredSearch,
    markUpdated,
    refreshToken,
    setError,
    setLoading,
    setRecords,
    sortBy,
    statusFilter,
  ]);

  useEffect(() => {
    const listener = (message: unknown) => {
      const candidate = message as Partial<OrdersChangedMessage>;

      if (candidate?.type !== 'orders.changed') {
        return;
      }

      setRefreshToken((current) => current + 1);
    };

    chrome.runtime.onMessage.addListener(listener);

    return () => {
      chrome.runtime.onMessage.removeListener(listener);
    };
  }, []);

  const syncLabel = lastUpdatedAt
    ? `最近更新 ${new Date(lastUpdatedAt).toLocaleTimeString('zh-TW', {
        hour: '2-digit',
        minute: '2-digit',
      })}`
    : '尚未同步';

  return (
    <main className="shell">
      <header className="hero">
        <p className="hero-eyebrow">EC Order Aggregator</p>
        <h1>台灣電商購買紀錄</h1>
        <p className="hero-copy">PChome、momo、蝦皮、Yahoo 的訂單會在支援頁面被掃描後，統一收斂到這裡。</p>
        <div className="hero-meta">
          <span>{syncLabel}</span>
          <span>{error ? '同步狀態異常' : '資料來源：IndexedDB'}</span>
        </div>
      </header>

      <SearchBar value={search} total={total} loading={loading} onChange={setSearch} />

      <FilterBar
        sortBy={sortBy}
        statusFilter={statusFilter}
        theme={theme}
        onSortChange={setSortBy}
        onStatusChange={setStatusFilter}
        onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        onRefresh={() => setRefreshToken((current) => current + 1)}
      />

      {error ? <section className="error-banner">{error}</section> : null}

      <PurchaseList records={records} loading={loading} />
    </main>
  );
}

