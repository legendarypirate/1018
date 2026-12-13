'use client';

import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface TableFooterProps {
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
  pageSizeOptions?: number[];
  onPageSizeChange: (size: number) => void;
  onPageChange: (page: number) => void;
  className?: string;
}

export function TableFooter({
  total,
  page,
  totalPages,
  pageSize,
  pageSizeOptions = [10, 50, 100, 1000],
  onPageSizeChange,
  onPageChange,
  className,
}: TableFooterProps) {
  const pages = Math.max(1, totalPages);

  return (
    <div
      className={cn(
        'border-t border-[color:var(--table-row-line)] bg-[color:var(--table-header-bg)] px-3 py-2',
        className,
      )}
    >
      <div className="flex flex-col items-center justify-between gap-2 text-sm font-medium text-foreground md:flex-row">
        <div>
          Бүгд {total} мэдээлэл, {page}-р хуудас / нийт {pages} хуудас
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
            <SelectTrigger className="h-8 w-[72px] cursor-pointer text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((s) => (
                <SelectItem key={s} value={String(s)} className="text-sm">
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="rounded-md px-2 py-1 text-sm hover:bg-muted disabled:opacity-40"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              Өмнөх
            </button>
            <span className="min-w-[2rem] text-center text-sm tabular-nums">{page}</span>
            <button
              type="button"
              className="rounded-md px-2 py-1 text-sm hover:bg-muted disabled:opacity-40"
              disabled={page >= pages}
              onClick={() => onPageChange(page + 1)}
            >
              Дараах
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}