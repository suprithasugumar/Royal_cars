import React from 'react';
import { cn } from '../utils';
import { Card } from './Card';

export interface ResponsiveTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => React.ReactNode;
}

export interface ResponsiveTableProps<T> {
  data: T[];
  columns: ResponsiveTableColumn<T>[];
  getRowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  emptyState?: React.ReactNode;
  className?: string;
}

/**
 * Renders a semantic data table on md+ screens and a stacked card list on mobile (<768px).
 */
export function ResponsiveTable<T>({
  data,
  columns,
  getRowKey,
  onRowClick,
  emptyState,
  className,
}: ResponsiveTableProps<T>) {
  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className={cn('w-full', className)}>
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block overflow-x-auto rounded-card border border-outline-variant bg-surface-card shadow-card">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-surface-container/70 border-b border-outline-variant text-xs font-semibold text-on-surface-variant">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'px-4 py-3 whitespace-nowrap',
                    col.align === 'right' && 'text-right'
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/60">
            {data.map((row) => (
              <tr
                key={getRowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'transition-colors',
                  onRowClick &&
                    'cursor-pointer hover:bg-surface-container/50 focus-within:bg-surface-container/50'
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-4 py-3 align-middle text-on-surface',
                      col.align === 'right' && 'text-right'
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Card List */}
      <div className="flex flex-col gap-3 md:hidden">
        {data.map((row) => (
          <Card
            key={getRowKey(row)}
            padding="md"
            interactive={Boolean(onRowClick)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className="flex flex-col gap-2"
          >
            {columns.map((col) => (
              <div
                key={col.key}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <span className="font-medium text-on-surface-variant">
                  {col.header}
                </span>
                <span className="font-semibold text-on-surface text-right">
                  {col.render(row)}
                </span>
              </div>
            ))}
          </Card>
        ))}
      </div>
    </div>
  );
}
