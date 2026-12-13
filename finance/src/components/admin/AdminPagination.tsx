'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface AdminPaginationProps {
  current: number;
  pageSize: number;
  total: number;
  pageSizeOptions?: number[];
  onChange: (page: number, pageSize: number) => void;
}

export default function AdminPagination({
  current,
  pageSize,
  total,
  pageSizeOptions = [10, 50, 100],
  onChange,
}: AdminPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(current, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-end gap-3 py-3">
      <Select
        value={String(pageSize)}
        onValueChange={(v) => onChange(1, Number(v))}
      >
        <SelectTrigger className="w-[100px] h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {pageSizeOptions.map((n) => (
            <SelectItem key={n} value={String(n)}>
              {n} / хуудас
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="text-sm font-medium text-foreground">
        {safePage} / {totalPages} · Нийт {total}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={safePage <= 1}
        onClick={() => onChange(safePage - 1, pageSize)}
      >
        Өмнөх
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={safePage >= totalPages}
        onClick={() => onChange(safePage + 1, pageSize)}
      >
        Дараах
      </Button>
    </div>
  );
}