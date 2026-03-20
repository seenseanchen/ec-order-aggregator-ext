import { useDeferredValue, useEffect, useState } from 'react';

import type {
  OrdersChangedMessage,
  OrdersListResult,
  OrdersMutationResult,
  OrdersRefreshActiveTabResult,
} from '../shared/messaging/contracts';
import type { PurchasePlatform } from '../shared/models/purchase';
import { expectSuccess } from '../shared/messaging/runtime';
import { BulkActionBar } from './components/BulkActionBar';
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
    platformFilter,
    dateFrom,
    dateTo,
    visibilityFilter,
    sortBy,
    records,
    total,
    loading,
    error,
    lastUpdatedAt,
    setTheme,
    setSearch,
    setStatusFilter,
    togglePlatformFilter,
    setDateFrom,
    setDateTo,
    setVisibilityFilter,
    setSortBy,
    setRecords,
    setLoading,
    setError,
    markUpdated,
  } = useUiStore();
  const deferredSearch = useDeferredValue(search);
  const [themeHydrated, setThemeHydrated] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [manualRefreshLoading, setManualRefreshLoading] = useState(false);
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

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
              platforms: platformFilter,
              dateFrom: dateFrom || undefined,
              dateTo: dateTo || undefined,
              visibility: visibilityFilter,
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
    platformFilter,
    dateFrom,
    dateTo,
    visibilityFilter,
  ]);

  useEffect(() => {
    const visibleIds = new Set(records.map((record) => record.id));
    setSelectedIds((current) => current.filter((id) => visibleIds.has(id)));
  }, [records]);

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

  async function handleManualRefresh() {
    setManualRefreshLoading(true);
    setError(undefined);

    try {
      await expectSuccess<OrdersRefreshActiveTabResult>({
        type: 'orders.refreshActiveTab',
        payload: {
          showAlert: true,
        },
      });

      markUpdated();
    } catch (runtimeError) {
      setError(runtimeError instanceof Error ? runtimeError.message : '無法重新抓取目前頁面。');
    } finally {
      setManualRefreshLoading(false);
    }
  }

  async function runMutation(
    action: () => Promise<OrdersMutationResult>,
    options?: {
      clearAllSelection?: boolean;
    },
  ) {
    setBulkActionLoading(true);
    setError(undefined);

    try {
      await action();
      if (options?.clearAllSelection !== false) {
        setSelectedIds([]);
      }
      setRefreshToken((current) => current + 1);
      markUpdated();
    } catch (runtimeError) {
      setError(runtimeError instanceof Error ? runtimeError.message : '操作失敗。');
    } finally {
      setBulkActionLoading(false);
    }
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((existingId) => existingId !== id) : [...current, id],
    );
  }

  function selectAllVisible() {
    setSelectedIds(records.map((record) => record.id));
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  function confirmDelete(message: string): boolean {
    return window.confirm(message);
  }

  async function deleteByIds(ids: string[]) {
    await runMutation(() =>
      expectSuccess<OrdersMutationResult>({
        type: 'orders.delete',
        payload: {
          selector: {
            ids,
          },
        },
      }),
    );
  }

  async function setHiddenByIds(ids: string[], hidden: boolean) {
    await runMutation(() =>
      expectSuccess<OrdersMutationResult>({
        type: 'orders.setHidden',
        payload: {
          selector: {
            ids,
          },
          hidden,
        },
      }),
    );
  }

  async function handleDeleteSelected() {
    if (selectedIds.length === 0 || !confirmDelete(`確定要刪除已勾選的 ${selectedIds.length} 筆資料嗎？`)) {
      return;
    }

    await deleteByIds(selectedIds);
  }

  async function handleDeleteVisible() {
    if (records.length === 0 || !confirmDelete(`確定要刪除目前篩選結果的 ${records.length} 筆資料嗎？`)) {
      return;
    }

    await deleteByIds(records.map((record) => record.id));
  }

  async function handleDeleteAll() {
    if (!confirmDelete('確定要刪除全部資料嗎？這包含一般清單與隱藏清單，且無法復原。')) {
      return;
    }

    await runMutation(() =>
      expectSuccess<OrdersMutationResult>({
        type: 'orders.delete',
        payload: {
          selector: {
            all: true,
          },
        },
      }),
    );
  }

  async function handleHideSelected() {
    if (selectedIds.length === 0) {
      return;
    }

    await setHiddenByIds(selectedIds, true);
  }

  async function handleHideVisible() {
    if (records.length === 0) {
      return;
    }

    await setHiddenByIds(records.map((record) => record.id), true);
  }

  async function handleUnhideSelected() {
    if (selectedIds.length === 0) {
      return;
    }

    await setHiddenByIds(selectedIds, false);
  }

  async function handleUnhideVisible() {
    if (records.length === 0) {
      return;
    }

    await setHiddenByIds(records.map((record) => record.id), false);
  }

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
        platformFilter={platformFilter}
        dateFrom={dateFrom}
        dateTo={dateTo}
        visibilityFilter={visibilityFilter}
        theme={theme}
        manualRefreshLoading={manualRefreshLoading}
        onSortChange={setSortBy}
        onStatusChange={setStatusFilter}
        onTogglePlatform={(platform: PurchasePlatform) => togglePlatformFilter(platform)}
        onDateFromChange={setDateFrom}
        onDateToChange={setDateTo}
        onVisibilityChange={setVisibilityFilter}
        onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        onRefresh={() => setRefreshToken((current) => current + 1)}
        onManualRefresh={handleManualRefresh}
      />

      <BulkActionBar
        selectedCount={selectedIds.length}
        visibleCount={records.length}
        hiddenListMode={visibilityFilter === 'hidden'}
        loading={bulkActionLoading}
        onSelectAllVisible={selectAllVisible}
        onClearSelection={clearSelection}
        onDeleteSelected={handleDeleteSelected}
        onDeleteVisible={handleDeleteVisible}
        onDeleteAll={handleDeleteAll}
        onHideSelected={handleHideSelected}
        onHideVisible={handleHideVisible}
        onUnhideSelected={handleUnhideSelected}
        onUnhideVisible={handleUnhideVisible}
      />

      {error ? <section className="error-banner">{error}</section> : null}

      <PurchaseList
        records={records}
        loading={loading}
        visibilityFilter={visibilityFilter}
        selectedIds={selectedIds}
        onToggleSelected={toggleSelected}
      />
    </main>
  );
}
