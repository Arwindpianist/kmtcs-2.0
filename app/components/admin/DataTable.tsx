'use client';

import { useState, useMemo, type ReactNode } from 'react';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { Skeleton } from '@/app/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select';
import { DatePicker } from '@/app/components/ui/date-picker';
import { adminFieldClass } from '@/app/components/admin/AdminUI';

interface Column<T> {
  key: string;
  label: string;
  sortable?: boolean;
  render?: (item: T) => ReactNode;
  width?: string;
  cellClassName?: string;
  headerClassName?: string;
}

interface Filter {
  key: string;
  label: string;
  type: 'select' | 'date' | 'text';
  options?: { value: string; label: string }[];
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  filters?: Filter[];
  searchable?: boolean;
  searchPlaceholder?: string;
  pageSize?: number;
  onRowClick?: (item: T) => void;
  actions?: (item: T) => ReactNode;
  emptyMessage?: string;
  loading?: boolean;
  /** Column key used as the primary line in the mobile list. Defaults to columns[0]. */
  mobileTitleKey?: string;
}

type SortDirection = 'asc' | 'desc' | null;

function cellContent<T extends Record<string, unknown>>(
  column: Column<T>,
  item: T
): ReactNode {
  if (column.render) return column.render(item);
  const value = item[column.key];
  if (value === null || value === undefined) return '';
  return String(value);
}

/** Prefer a plain field value on mobile so dense desktop cell renders don't crush titles. */
function mobilePlainText<T extends Record<string, unknown>>(
  column: Column<T> | null | undefined,
  item: T
): string {
  if (!column) return '';
  const value = item[column.key];
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Active' : 'Inactive';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value instanceof Date) {
    return value.toLocaleDateString('en-GB');
  }
  return '';
}

function mobileSecondaryText<T extends Record<string, unknown>>(
  column: Column<T> | null | undefined,
  item: T
): ReactNode {
  if (!column) return null;
  const plain = mobilePlainText(column, item);
  if (plain) return plain;
  return cellContent(column, item);
}

export default function DataTable<T extends Record<string, any>>({
  data,
  columns,
  filters = [],
  searchable = true,
  searchPlaceholder = 'Search...',
  pageSize: initialPageSize = 25,
  onRowClick,
  actions,
  emptyMessage = 'No data available',
  loading = false,
  mobileTitleKey,
}: DataTableProps<T>) {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>({});
  const [showFilters, setShowFilters] = useState(false);

  const titleColumn = useMemo(() => {
    if (mobileTitleKey) {
      return columns.find((col) => col.key === mobileTitleKey) || columns[0];
    }
    return columns[0];
  }, [columns, mobileTitleKey]);

  const secondaryColumns = useMemo(() => {
    return columns.filter((col) => col.key !== titleColumn?.key).slice(0, 2);
  }, [columns, titleColumn]);

  // Filter data
  const filteredData = useMemo(() => {
    let result = [...data];

    // Apply search
    if (searchable && searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter((item) => {
        return columns.some((col) => {
          const value = item[col.key];
          return value && String(value).toLowerCase().includes(term);
        });
      });
    }

    // Apply filters
    Object.entries(activeFilters).forEach(([key, value]) => {
      if (value) {
        result = result.filter((item) => {
          const itemValue = item[key];
          const filter = filters.find((f) => f.key === key);

          if (filter?.type === 'date') {
            const filterDate = new Date(value);
            const itemDate = new Date(itemValue);
            return itemDate >= filterDate;
          }

          if (filter?.type === 'select' && (value === 'true' || value === 'false')) {
            return String(itemValue) === value;
          }

          return String(itemValue) === String(value);
        });
      }
    });

    return result;
  }, [data, searchTerm, activeFilters, columns, searchable, filters]);

  // Sort data
  const sortedData = useMemo(() => {
    if (!sortColumn || !sortDirection) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aValue = a[sortColumn];
      const bValue = b[sortColumn];

      if (aValue === null || aValue === undefined) return 1;
      if (bValue === null || bValue === undefined) return -1;

      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortDirection === 'asc'
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }

      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
      }

      const aStr = String(aValue);
      const bStr = String(bValue);
      return sortDirection === 'asc' ? aStr.localeCompare(bStr) : bStr.localeCompare(aStr);
    });
  }, [filteredData, sortColumn, sortDirection]);

  // Paginate data
  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedData = sortedData.slice(startIndex, endIndex);

  const handleSort = (columnKey: string) => {
    if (sortColumn === columnKey) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else if (sortDirection === 'desc') {
        setSortColumn(null);
        setSortDirection(null);
      } else {
        setSortDirection('asc');
      }
    } else {
      setSortColumn(columnKey);
      setSortDirection('asc');
    }
  };

  const handleFilterChange = (key: string, value: string) => {
    setActiveFilters((prev) => ({
      ...prev,
      [key]: value || undefined,
    }));
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setActiveFilters({});
    setSearchTerm('');
    setCurrentPage(1);
  };

  const activeFilterCount =
    Object.values(activeFilters).filter((v) => v).length + (searchTerm ? 1 : 0);

  const toolbar = (
    <div className="border-b border-slate-200 bg-slate-50 p-4 max-lg:mb-3 max-lg:rounded-2xl max-lg:border-0 max-lg:bg-white max-lg:p-2 max-lg:shadow-none lg:p-4">
      <div className="flex items-center gap-2 sm:gap-4">
        <div className="min-w-0 flex-1">
          {searchable && (
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder={searchPlaceholder}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-xl border-0 bg-[#F2F2F7] py-2.5 pl-10 pr-3 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 lg:rounded-lg lg:border lg:border-slate-300 lg:bg-white lg:py-2 lg:pr-4 lg:text-sm lg:focus:border-indigo-500"
              />
            </div>
          )}
        </div>

        {filters.length > 0 && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              aria-label="Filters"
              className={`relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors lg:h-auto lg:w-auto lg:gap-2 lg:rounded-lg lg:border lg:px-4 lg:py-2 lg:text-sm ${
                showFilters || activeFilterCount > 0
                  ? 'bg-indigo-50 text-indigo-700 lg:border-indigo-300'
                  : 'bg-[#F2F2F7] text-slate-600 hover:bg-slate-200/70 lg:border-slate-300 lg:bg-white lg:hover:bg-slate-50'
              }`}
            >
              <FunnelIcon className="h-5 w-5 lg:h-4 lg:w-4" />
              <span className="hidden lg:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-semibold text-white lg:static lg:ml-0 lg:h-auto lg:min-w-0 lg:rounded-full lg:px-2 lg:py-0.5 lg:text-xs">
                  {activeFilterCount}
                </span>
              )}
            </button>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                aria-label="Clear filters"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F2F2F7] text-slate-500 hover:text-slate-800 lg:h-auto lg:w-auto lg:gap-1 lg:bg-transparent lg:px-3 lg:py-2 lg:text-sm"
              >
                <XMarkIcon className="h-5 w-5 lg:h-4 lg:w-4" />
                <span className="hidden lg:inline">Clear</span>
              </button>
            )}
          </div>
        )}
      </div>

      {showFilters && filters.length > 0 && (
        <div className="mt-3 border-t border-black/[0.06] pt-3 max-lg:px-1 lg:mt-4 lg:border-slate-200 lg:pt-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
            {filters.map((filter) => (
              <div key={filter.key} className="min-w-0">
                <label className="mb-1 block break-words text-xs font-medium text-slate-500 lg:text-sm lg:text-slate-700">
                  {filter.label}
                </label>
                {filter.type === 'select' && filter.options ? (
                  <Select
                    value={activeFilters[filter.key] || '__all__'}
                    onValueChange={(value) =>
                      handleFilterChange(filter.key, value === '__all__' ? '' : value)
                    }
                  >
                    <SelectTrigger className={adminFieldClass}>
                      <SelectValue placeholder="All" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All</SelectItem>
                      {filter.options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : filter.type === 'date' ? (
                  <DatePicker
                    value={activeFilters[filter.key] || ''}
                    onChange={(value) => handleFilterChange(filter.key, value)}
                    placeholder={filter.label}
                  />
                ) : (
                  <input
                    type="text"
                    value={activeFilters[filter.key] || ''}
                    onChange={(e) => handleFilterChange(filter.key, e.target.value)}
                    placeholder={filter.label}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const paginationDesktop = (
    <div className="hidden border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6 lg:block">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="break-words text-sm text-slate-700">
          Showing <span className="font-medium">{sortedData.length === 0 ? 0 : startIndex + 1}</span>{' '}
          to <span className="font-medium">{Math.min(endIndex, sortedData.length)}</span> of{' '}
          <span className="font-medium">{sortedData.length}</span> results
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="rounded-lg border border-slate-300 px-3 py-2 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeftIcon className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-1">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`rounded-lg border px-3 py-2 ${
                    currentPage === pageNum
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-300 hover:bg-white'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages || sortedData.length === 0}
            className="rounded-lg border border-slate-300 px-3 py-2 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronRightIcon className="h-5 w-5" />
          </button>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => {
              setPageSize(Number(value));
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="ml-2 h-10 w-[4.5rem] rounded-xl border-slate-300">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="25">25</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );

  const paginationMobile = (
    <div className="mt-3 flex items-center justify-center gap-4 lg:hidden">
      <button
        type="button"
        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
        disabled={currentPage === 1}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronLeftIcon className="h-5 w-5" />
        <span className="sr-only">Previous page</span>
      </button>
      <p className="min-w-[4rem] text-center text-[13px] font-medium tabular-nums text-slate-500">
        {sortedData.length === 0 ? '0' : `${currentPage} / ${totalPages}`}
      </p>
      <button
        type="button"
        onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
        disabled={currentPage === totalPages || sortedData.length === 0}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronRightIcon className="h-5 w-5" />
        <span className="sr-only">Next page</span>
      </button>
    </div>
  );

  if (loading) {
    return (
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none">
        <div className="mb-3 rounded-2xl bg-white p-2 lg:mb-0 lg:rounded-none lg:border-b lg:border-gray-200 lg:bg-gray-50 lg:p-4">
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
        <div className="hidden space-y-4 p-4 lg:block">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="grid grid-cols-12 items-center gap-4">
              <Skeleton className="col-span-4 h-5" />
              <Skeleton className="col-span-3 h-5" />
              <Skeleton className="col-span-2 h-5" />
              <Skeleton className="col-span-1 h-6 rounded-full" />
              <Skeleton className="col-span-2 h-8 rounded-lg" />
            </div>
          ))}
        </div>
        <div className="overflow-hidden rounded-2xl bg-white lg:hidden">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-3 border-b border-black/[0.06] px-4 py-4 last:border-b-0"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
              <Skeleton className="h-4 w-4 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm max-lg:overflow-visible max-lg:rounded-none max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none">
      {toolbar}

      {/* Mobile inset list */}
      <div className="lg:hidden">
        {paginatedData.length === 0 ? (
          <div className="rounded-2xl bg-white px-4 py-14 text-center text-[15px] text-slate-400">
            {emptyMessage}
          </div>
        ) : (
          <ul className="overflow-hidden rounded-2xl bg-white">
            {paginatedData.map((item, index) => {
              const titleText =
                mobilePlainText(titleColumn, item) ||
                (titleColumn ? cellContent(titleColumn, item) : null);
              const metaParts = secondaryColumns
                .map((column) => {
                  const text = mobilePlainText(column, item);
                  if (text) return text;
                  // Skip rich renders for meta — keep the row scannable
                  const value = item[column.key];
                  if (value === null || value === undefined || typeof value === 'object') {
                    return '';
                  }
                  return String(value);
                })
                .filter(Boolean);

              return (
                <li
                  key={index}
                  className="border-b border-black/[0.06] last:border-b-0"
                >
                  <div
                    role={onRowClick ? 'button' : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={() => onRowClick?.(item)}
                    onKeyDown={(event) => {
                      if (!onRowClick) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onRowClick(item);
                      }
                    }}
                    className={`px-4 py-3.5 transition-colors active:bg-black/[0.03] ${
                      onRowClick ? 'cursor-pointer' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900">
                          {titleText}
                        </div>
                        {metaParts.length > 0 ? (
                          <p className="mt-1 line-clamp-1 text-[13px] leading-snug text-slate-500">
                            {metaParts.join(' · ')}
                          </p>
                        ) : secondaryColumns[0] ? (
                          <div className="mt-1 line-clamp-1 text-[13px] leading-snug text-slate-500">
                            {mobileSecondaryText(secondaryColumns[0], item)}
                          </div>
                        ) : null}
                      </div>
                      {actions ? (
                        <div
                          className="flex shrink-0 items-center gap-1.5 pt-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {actions(item)}
                        </div>
                      ) : onRowClick ? (
                        <ChevronRightIcon
                          className="mt-0.5 h-5 w-5 shrink-0 text-slate-300"
                          aria-hidden
                        />
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {paginationMobile}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="sticky top-0 bg-slate-50">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`px-3 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500 lg:px-4 ${
                    column.sortable ? 'cursor-pointer hover:bg-slate-100' : ''
                  } ${column.headerClassName || ''}`}
                  style={column.width ? { width: column.width, minWidth: column.width } : undefined}
                  onClick={() => column.sortable && handleSort(column.key)}
                >
                  <div className="flex min-w-0 items-center gap-2 break-words">
                    <span className="min-w-0 break-words">{column.label}</span>
                    {column.sortable && sortColumn === column.key ? (
                      sortDirection === 'asc' ? (
                        <ArrowUpIcon className="h-4 w-4 shrink-0" />
                      ) : sortDirection === 'desc' ? (
                        <ArrowDownIcon className="h-4 w-4 shrink-0" />
                      ) : null
                    ) : null}
                  </div>
                </th>
              ))}
              {actions ? (
                <th
                  scope="col"
                  className="whitespace-nowrap px-3 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-slate-500 lg:px-4"
                >
                  Actions
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {paginatedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (actions ? 1 : 0)}
                  className="px-6 py-12 text-center"
                >
                  <div className="break-words text-slate-500">{emptyMessage}</div>
                </td>
              </tr>
            ) : (
              paginatedData.map((item, index) => (
                <tr
                  key={index}
                  className={`transition-colors duration-200 hover:bg-indigo-50/40 ${
                    onRowClick ? 'cursor-pointer' : ''
                  }`}
                  onClick={() => onRowClick?.(item)}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-3 py-3 align-middle text-sm text-slate-900 lg:px-4 ${
                        column.cellClassName || 'min-w-0 whitespace-normal break-words'
                      }`}
                    >
                      {cellContent(column, item)}
                    </td>
                  ))}
                  {actions ? (
                    <td
                      className="whitespace-nowrap px-3 py-3 align-middle text-right text-sm font-medium lg:px-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-nowrap items-center justify-end gap-2">
                        {actions(item)}
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {paginationDesktop}
    </div>
  );
}
