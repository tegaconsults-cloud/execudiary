'use client';

import { ReactNode } from 'react';
import { ChevronUp, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TableSkeleton } from './LoadingSkeleton';

export interface ColumnDef<T = Record<string, unknown>> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  sortable?: boolean;
}

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

interface DataTableProps<T extends { id: string }> {
  columns: ColumnDef<T>[];
  data: T[];
  pagination: PaginationProps;
  onSort?: (key: string, dir: 'asc' | 'desc') => void;
  searchValue?: string;
  onSearch?: (v: string) => void;
  rowSelection?: { selected: string[]; onToggle: (id: string) => void };
  isLoading?: boolean;
  emptyState?: ReactNode;
  sortKey?: string;
  sortDir?: 'asc' | 'desc';
}

export default function DataTable<T extends { id: string }>({
  columns,
  data,
  pagination,
  onSort,
  searchValue,
  onSearch,
  rowSelection,
  isLoading,
  emptyState,
  sortKey,
  sortDir = 'asc',
}: DataTableProps<T>) {
  const totalPages = Math.ceil(pagination.total / pagination.pageSize);

  const handleSort = (key: string) => {
    if (!onSort) return;
    if (sortKey === key) {
      onSort(key, sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      onSort(key, 'asc');
    }
  };

  return (
    <div className="bg-surface rounded-xl border border-border overflow-hidden">
      {/* Search bar */}
      {onSearch !== undefined && (
        <div className="p-4 border-b border-border">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-textMuted" />
            <input
              type="text"
              placeholder="Search…"
              value={searchValue ?? ''}
              onChange={(e) => onSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-border text-sm text-primary placeholder-textMuted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
            />
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton />
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-background">
                {rowSelection && (
                  <th className="w-10 px-4 py-3">
                    <span className="sr-only">Select</span>
                  </th>
                )}
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={cn(
                      'px-4 py-3 text-left font-semibold text-textMuted uppercase text-xs tracking-wide',
                      col.sortable && onSort && 'cursor-pointer select-none hover:text-primary'
                    )}
                    onClick={() => col.sortable && handleSort(col.key)}
                  >
                    <span className="flex items-center gap-1">
                      {col.header}
                      {col.sortable && onSort && (
                        <span className="flex flex-col">
                          <ChevronUp
                            className={cn(
                              'h-3 w-3 -mb-0.5',
                              sortKey === col.key && sortDir === 'asc'
                                ? 'text-primary'
                                : 'text-border'
                            )}
                          />
                          <ChevronDown
                            className={cn(
                              'h-3 w-3 -mt-0.5',
                              sortKey === col.key && sortDir === 'desc'
                                ? 'text-primary'
                                : 'text-border'
                            )}
                          />
                        </span>
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + (rowSelection ? 1 : 0)}
                    className="text-center py-8"
                  >
                    {emptyState ?? (
                      <span className="text-textMuted text-sm">
                        No data available
                      </span>
                    )}
                  </td>
                </tr>
              ) : (
                data.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={cn(
                      'border-b border-border last:border-0 hover:bg-background/50 transition',
                      idx % 2 === 0 ? '' : 'bg-background/30'
                    )}
                  >
                    {rowSelection && (
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={rowSelection.selected.includes(row.id)}
                          onChange={() => rowSelection.onToggle(row.id)}
                          className="rounded border-border text-primary focus:ring-primary"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td key={col.key} className="px-4 py-3 text-primary">
                        {col.render
                          ? col.render(row)
                          : String(
                              (row as Record<string, unknown>)[col.key] ?? ''
                            )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {!isLoading && pagination.total > 0 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-border">
          <span className="text-xs text-textMuted">
            Showing{' '}
            {Math.min(
              (pagination.page - 1) * pagination.pageSize + 1,
              pagination.total
            )}{' '}
            –{' '}
            {Math.min(pagination.page * pagination.pageSize, pagination.total)}{' '}
            of {pagination.total}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="px-3 py-1 rounded border border-border text-sm text-primary hover:bg-background disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Previous
            </button>
            <span className="text-sm text-textMuted">
              {pagination.page} / {totalPages}
            </span>
            <button
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              disabled={pagination.page >= totalPages}
              className="px-3 py-1 rounded border border-border text-sm text-primary hover:bg-background disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
