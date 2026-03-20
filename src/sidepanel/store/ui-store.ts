import { create } from 'zustand';

import type {
  PurchasePlatform,
  PurchaseRecord,
  PurchaseSort,
  PurchaseStatus,
  PurchaseVisibilityFilter,
} from '../../shared/models/purchase';

export type ThemeMode = 'light' | 'dark';

type UiState = {
  theme: ThemeMode;
  search: string;
  statusFilter: PurchaseStatus | 'all';
  platformFilter: PurchasePlatform[];
  dateFrom: string;
  dateTo: string;
  visibilityFilter: Exclude<PurchaseVisibilityFilter, 'all'>;
  sortBy: PurchaseSort;
  records: PurchaseRecord[];
  total: number;
  loading: boolean;
  error?: string;
  lastUpdatedAt?: string;
  setTheme: (theme: ThemeMode) => void;
  setSearch: (search: string) => void;
  setStatusFilter: (status: PurchaseStatus | 'all') => void;
  togglePlatformFilter: (platform: PurchasePlatform) => void;
  setDateFrom: (dateFrom: string) => void;
  setDateTo: (dateTo: string) => void;
  setVisibilityFilter: (visibilityFilter: Exclude<PurchaseVisibilityFilter, 'all'>) => void;
  setSortBy: (sortBy: PurchaseSort) => void;
  setRecords: (records: PurchaseRecord[], total: number) => void;
  setLoading: (loading: boolean) => void;
  setError: (error?: string) => void;
  markUpdated: () => void;
};

export const useUiStore = create<UiState>((set) => ({
  theme: 'light',
  search: '',
  statusFilter: 'all',
  platformFilter: [],
  dateFrom: '',
  dateTo: '',
  visibilityFilter: 'visible',
  sortBy: 'purchaseDateDesc',
  records: [],
  total: 0,
  loading: false,
  error: undefined,
  lastUpdatedAt: undefined,
  setTheme: (theme) => set({ theme }),
  setSearch: (search) => set({ search }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  togglePlatformFilter: (platform) =>
    set((state) => ({
      platformFilter: state.platformFilter.includes(platform)
        ? state.platformFilter.filter((current) => current !== platform)
        : [...state.platformFilter, platform],
    })),
  setDateFrom: (dateFrom) => set({ dateFrom }),
  setDateTo: (dateTo) => set({ dateTo }),
  setVisibilityFilter: (visibilityFilter) => set({ visibilityFilter }),
  setSortBy: (sortBy) => set({ sortBy }),
  setRecords: (records, total) => set({ records, total }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  markUpdated: () => set({ lastUpdatedAt: new Date().toISOString() }),
}));
