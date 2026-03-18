import { create } from 'zustand';

import type {
  PurchaseRecord,
  PurchaseSort,
  PurchaseStatus,
} from '../../shared/models/purchase';

export type ThemeMode = 'light' | 'dark';

type UiState = {
  theme: ThemeMode;
  search: string;
  statusFilter: PurchaseStatus | 'all';
  sortBy: PurchaseSort;
  records: PurchaseRecord[];
  total: number;
  loading: boolean;
  error?: string;
  lastUpdatedAt?: string;
  setTheme: (theme: ThemeMode) => void;
  setSearch: (search: string) => void;
  setStatusFilter: (status: PurchaseStatus | 'all') => void;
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
  sortBy: 'purchaseDateDesc',
  records: [],
  total: 0,
  loading: false,
  error: undefined,
  lastUpdatedAt: undefined,
  setTheme: (theme) => set({ theme }),
  setSearch: (search) => set({ search }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setSortBy: (sortBy) => set({ sortBy }),
  setRecords: (records, total) => set({ records, total }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  markUpdated: () => set({ lastUpdatedAt: new Date().toISOString() }),
}));

