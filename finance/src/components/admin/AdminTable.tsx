'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export interface AdminTableColumn<T> {
  key: string;
  title: string;
  className?: string;
  render?: (row: T, index: number) => React.ReactNode;
  dataIndex?: keyof T | string;
}

export interface AdminTableProps<T> {
  columns: AdminTableColumn<T>[];
  data: T[];
  rowKey: keyof T | ((row: T) => string | number);
  loading?: boolean;
  emptyText?: string;
  rowClassName?: (row: T) => string | undefined;
  compact?: boolean;
}

function getRowKey<T>(row: T, rowKey: AdminTableProps<T>['rowKey']): string {
  if (typeof rowKey === 'function') return String(rowKey(row));
  return String(row[rowKey]);
}

function getCellValue<T>(row: T, col: AdminTableColumn<T>): React.ReactNode {
  if (col.render) return col.render(row, 0);
  if (col.dataIndex) {
    const val = (row as Record<string, unknown>)[col.dataIndex as string];
    return val == null || val === '' ? '—' : String(val);
  }
  return '—';
}

export default function AdminTable<T extends object>({
  columns,
  data,
  rowKey,
  loading,
  emptyText = 'Мэдээлэл байхгүй',
  rowClassName,
  compact,
}: AdminTableProps<T>) {
  return (
    <div
      className={cn(
        'overflow-x-auto rounded-lg border border-[color:var(--table-row-line)] bg-card',
        compact ? 'admin-shadcn-table-compact' : 'admin-shadcn-table-standard',
        loading && 'opacity-60',
      )}
    >
      <table className="w-full caption-bottom text-foreground">
        <TableHeader className="bg-[color:var(--table-header-bg)]">
          <TableRow className="border-[color:var(--table-row-line)] hover:bg-transparent">
            {columns.map((col) => (
              <TableHead key={col.key} className={col.className}>
                {col.title}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                {emptyText}
              </TableCell>
            </TableRow>
          ) : (
            data.map((row, index) => (
              <TableRow key={getRowKey(row, rowKey)} className={rowClassName?.(row)}>
                {columns.map((col) => (
                  <TableCell key={col.key} className={col.className}>
                    {col.render ? col.render(row, index) : getCellValue(row, col)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </table>
    </div>
  );
}