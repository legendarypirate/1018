'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { AdminDrawer } from '@/components/admin';
import {
  MInput,
  MSelect,
  MTable,
  MTableBody,
  MTableCell,
  MTableHead,
  MTableHeader,
  MTableRow,
  TableFooter,
  tableCardClass,
} from '@/components/custom';
import { cn } from '@/lib/utils';
import { Good, GoodHistory, GoodHistoryFilter } from '../types/good';
import { fetchGoodHistory } from '../services/good.service';

const FILTER_OPTIONS = [
  { value: 'all', label: 'Бүгд' },
  { value: 'create', label: 'Хүргэлт үүсгэсэн' },
  { value: 'return', label: 'Буцаалт / устгал' },
  { value: 'delivered', label: 'Хүргэлт амжилттай' },
  { value: 'admin', label: 'Админ орлого/зарлага' },
  { value: 'deleted', label: 'Устгасан' },
];

const TYPE_BADGE_CLASS: Record<number, string> = {
  1: 'bg-green-600',
  2: 'bg-red-600',
  3: 'bg-blue-600',
  4: 'bg-orange-500',
  5: 'bg-purple-600',
};

function actionLabel(h: GoodHistory): string {
  if (h.type === 1) return 'Админ орлого';
  if (h.type === 2) return 'Админ зарлага';
  if (h.type === 3) return 'Хүргэлтэнд нэмсэн';
  if (h.type === 4) return 'Агуулах руу буцаасан';
  if (h.type === 5) return 'Хүргэгдсэн';
  return 'Тодорхойгүй';
}

interface Props {
  open: boolean;
  onClose: () => void;
  good: Good | null;
}

export default function GoodHistoryDrawer({ open, onClose, good }: Props) {
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<GoodHistoryFilter>('all');
  const [phone, setPhone] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [rows, setRows] = useState<GoodHistory[]>([]);

  const load = useCallback(async () => {
    if (!good) return;
    setLoading(true);
    try {
      const result = await fetchGoodHistory(good.id, { page, pageSize, filter, phone });
      setRows(result.data);
      setTotal(result.pagination.total);
    } catch {
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [good, page, pageSize, filter, phone]);

  useEffect(() => {
    if (open && good) void load();
  }, [open, good, load]);

  useEffect(() => {
    if (open) setPage(1);
  }, [filter, phone, open]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title={`Түүх — ${good?.name || ''}`}
      widthClass="sm:max-w-[min(100vw,62rem)] lg:max-w-[62rem]"
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <MSelect
          className="w-[200px]"
          value={filter}
          onValueChange={(v) => setFilter((v || 'all') as GoodHistoryFilter)}
          options={FILTER_OPTIONS}
        />
        <MInput
          placeholder="Утсаар хайх"
          className="w-[160px]"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <Button type="button" size="sm" variant="outline" onClick={() => void load()}>
          Шинэчлэх
        </Button>
      </div>
      <div className={cn('relative overflow-auto', tableCardClass)}>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-neon" />
          </div>
        ) : (
          <MTable>
            <MTableHeader>
              <MTableRow>
                <MTableHead className="w-[140px]">Огноо</MTableHead>
                <MTableHead>Үйлдэл</MTableHead>
                <MTableHead className="w-[70px]">Тоо</MTableHead>
                <MTableHead className="w-[90px]">Агуулах</MTableHead>
                <MTableHead className="w-[100px]">Хүргэлтэнд</MTableHead>
                <MTableHead>Утас</MTableHead>
                <MTableHead>Код</MTableHead>
                <MTableHead>Тайлбар</MTableHead>
              </MTableRow>
            </MTableHeader>
            <MTableBody>
              {rows.length === 0 ? (
                <MTableRow>
                  <MTableCell colSpan={8} className="h-20 text-center text-muted-foreground">
                    Мэдээлэл байхгүй
                  </MTableCell>
                </MTableRow>
              ) : (
                rows.map((r) => (
                  <MTableRow key={r.id}>
                    <MTableCell>{dayjs(r.createdAt).format('YYYY-MM-DD HH:mm')}</MTableCell>
                    <MTableCell>
                      <Badge
                        className={cn(
                          'border-0 font-normal text-white',
                          TYPE_BADGE_CLASS[r.type] || 'bg-muted-foreground',
                        )}
                      >
                        {actionLabel(r)}
                      </Badge>
                    </MTableCell>
                    <MTableCell>{r.amount}</MTableCell>
                    <MTableCell>{r.stock_after != null ? r.stock_after : '—'}</MTableCell>
                    <MTableCell>{r.in_delivery_after != null ? r.in_delivery_after : '—'}</MTableCell>
                    <MTableCell>{r.delivery?.phone || '—'}</MTableCell>
                    <MTableCell>{r.delivery?.delivery_id || '—'}</MTableCell>
                    <MTableCell className="max-w-[200px] truncate">{r.comment || '—'}</MTableCell>
                  </MTableRow>
                ))
              )}
            </MTableBody>
          </MTable>
        )}
        <TableFooter
          total={total}
          page={page}
          totalPages={totalPages}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(s) => {
            setPageSize(s);
            setPage(1);
          }}
        />
      </div>
    </AdminDrawer>
  );
}