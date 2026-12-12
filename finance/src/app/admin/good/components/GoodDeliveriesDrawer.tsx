'use client';

import React, { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import { AdminDrawer } from '@/components/admin';
import {
  MTable,
  MTableBody,
  MTableCell,
  MTableHead,
  MTableHeader,
  MTableRow,
  tableCardClass,
} from '@/components/custom';
import { cn } from '@/lib/utils';
import { Good, GoodDeliveryRow, GoodStockBucket } from '../types/good';
import { fetchGoodDeliveries } from '../services/good.service';

const TYPE_LABELS: Record<GoodStockBucket, string> = {
  stock: 'Үлдэгдэл',
  in_delivery: 'Хүргэлтэнд',
  delivered: 'Хүргэгдсэн',
};

interface Props {
  open: boolean;
  onClose: () => void;
  good: Good | null;
  type: GoodStockBucket | null;
}

function statusBadge(color: string | undefined, label: React.ReactNode) {
  const isHex = color?.startsWith('#');
  return (
    <Badge
      className="border-0 font-normal text-white"
      style={isHex ? { backgroundColor: color } : undefined}
    >
      {label}
    </Badge>
  );
}

export default function GoodDeliveriesDrawer({ open, onClose, good, type }: Props) {
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<GoodDeliveryRow[]>([]);
  const [totalQuantity, setTotalQuantity] = useState(0);

  useEffect(() => {
    if (!open || !good || !type) {
      setRows([]);
      setTotalQuantity(0);
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const result = await fetchGoodDeliveries(good.id, type);
        if (cancelled) return;
        setRows(result.data || []);
        setTotalQuantity(result.meta?.total_quantity ?? 0);
      } catch {
        if (!cancelled) {
          setRows([]);
          setTotalQuantity(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, good?.id, type]);

  const counter =
    type === 'stock' ? good?.stock : type === 'in_delivery' ? good?.in_delivery : good?.delivered;

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title={`${good?.name || 'Бараа'} — ${type ? TYPE_LABELS[type] : ''}`}
      widthClass="sm:max-w-[min(100vw,56rem)] lg:max-w-[56rem]"
    >
      <p className="mb-3 text-sm text-muted-foreground">
        Тоолуур: <strong className="text-foreground">{counter ?? 0}</strong>
        {!loading && ` · Жагсаалт: ${rows.length} · Нийт тоо: ${totalQuantity}`}
      </p>
      {type === 'in_delivery' && (
        <p className="mb-3 text-xs text-muted-foreground">
          Шинэ, жолоочид хуваарилсан эсвэл хойшлуулсан идэвхтэй хүргэлтүүд.
        </p>
      )}
      <div className={cn('relative overflow-auto', tableCardClass)}>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-neon" />
          </div>
        ) : (
          <MTable>
            <MTableHeader>
              <MTableRow>
                <MTableHead className="w-[110px]">Код</MTableHead>
                <MTableHead className="w-[70px]">Тоо</MTableHead>
                <MTableHead className="w-[110px]">Утас</MTableHead>
                <MTableHead>Хаяг</MTableHead>
                <MTableHead>Жолооч</MTableHead>
                <MTableHead>Төлөв</MTableHead>
                <MTableHead className="w-[120px]">Огноо</MTableHead>
              </MTableRow>
            </MTableHeader>
            <MTableBody>
              {rows.length === 0 ? (
                <MTableRow>
                  <MTableCell colSpan={7} className="h-20 text-center text-muted-foreground">
                    Мэдээлэл байхгүй
                  </MTableCell>
                </MTableRow>
              ) : (
                rows.map((r) => (
                  <MTableRow key={r.id}>
                    <MTableCell>{r.delivery_id}</MTableCell>
                    <MTableCell>{r.quantity}</MTableCell>
                    <MTableCell>{r.phone}</MTableCell>
                    <MTableCell className="max-w-[200px] truncate">{r.address}</MTableCell>
                    <MTableCell>{r.driver?.username || '-'}</MTableCell>
                    <MTableCell>
                      {r.status_name
                        ? statusBadge(r.status_name.color, r.status_name.status)
                        : r.status}
                    </MTableCell>
                    <MTableCell>
                      {r.delivery_date
                        ? dayjs(r.delivery_date).format('YYYY-MM-DD')
                        : dayjs(r.createdAt).format('YYYY-MM-DD')}
                    </MTableCell>
                  </MTableRow>
                ))
              )}
            </MTableBody>
          </MTable>
        )}
      </div>
    </AdminDrawer>
  );
}