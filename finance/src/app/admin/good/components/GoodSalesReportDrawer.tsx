'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { AdminDrawer } from '@/components/admin';
import {
  MDatepicker,
  MTable,
  MTableBody,
  MTableCell,
  MTableHead,
  MTableHeader,
  MTableRow,
  tableCardClass,
} from '@/components/custom';
import { cn } from '@/lib/utils';
import { GoodSalesReportRow } from '../types/good';
import { fetchGoodSalesReport } from '../services/good.service';

type Props = {
  open: boolean;
  onClose: () => void;
  merchantId: number | null;
};

export default function GoodSalesReportDrawer({ open, onClose, merchantId }: Props) {
  const [dateYmd, setDateYmd] = useState(() => dayjs().format('YYYY-MM-DD'));
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<GoodSalesReportRow[]>([]);
  const [totals, setTotals] = useState({ quantity_sold: 0, line_total: 0 });
  const [reportDate, setReportDate] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchGoodSalesReport(dateYmd, merchantId ?? undefined);
      setRows(result.data);
      setTotals(result.meta.totals);
      setReportDate(result.meta.date);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Тайлан ачааллахад алдаа гарлаа');
      setRows([]);
      setTotals({ quantity_sold: 0, line_total: 0 });
    } finally {
      setLoading(false);
    }
  }, [dateYmd, merchantId]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title="Барааны тайлан"
      widthClass="sm:max-w-[min(100vw,45rem)]"
    >
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span>Огноо:</span>
        <MDatepicker value={dateYmd} onChange={setDateYmd} />
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        {reportDate
          ? `${reportDate} — хүргэгдсэн (борлуулсан) барааны тоо, нийт ${totals.quantity_sold.toLocaleString()} ширхэг`
          : 'Хүргэгдсэн төлөвт шилжсэн барааны тоо'}
      </p>
      <div className={cn('overflow-auto', tableCardClass)}>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-neon" />
          </div>
        ) : (
          <MTable>
            <MTableHeader>
              <MTableRow>
                <MTableHead>Агуулах</MTableHead>
                <MTableHead>Барааны нэр</MTableHead>
                <MTableHead className="text-right">Үнэ</MTableHead>
                <MTableHead className="text-right">Борлуулсан тоо</MTableHead>
                <MTableHead className="text-right">Нийт дүн</MTableHead>
              </MTableRow>
            </MTableHeader>
            <MTableBody>
              {rows.length === 0 ? (
                <MTableRow>
                  <MTableCell colSpan={5} className="h-20 text-center text-muted-foreground">
                    Энэ өдөр борлуулалт бүртгэгдээгүй
                  </MTableCell>
                </MTableRow>
              ) : (
                <>
                  {rows.map((row) => (
                    <MTableRow key={row.good_id}>
                      <MTableCell>{row.ware_name || '—'}</MTableCell>
                      <MTableCell>{row.name}</MTableCell>
                      <MTableCell className="text-right tabular-nums">
                        {Number(row.price || 0).toLocaleString()} ₮
                      </MTableCell>
                      <MTableCell className="text-right font-semibold tabular-nums">
                        {Number(row.quantity_sold || 0).toLocaleString()}
                      </MTableCell>
                      <MTableCell className="text-right tabular-nums">
                        {Number(row.line_total || 0).toLocaleString()} ₮
                      </MTableCell>
                    </MTableRow>
                  ))}
                  <MTableRow className="bg-muted/40 font-semibold">
                    <MTableCell colSpan={3}>Нийт</MTableCell>
                    <MTableCell className="text-right tabular-nums">
                      {totals.quantity_sold.toLocaleString()}
                    </MTableCell>
                    <MTableCell className="text-right tabular-nums">
                      {totals.line_total.toLocaleString()} ₮
                    </MTableCell>
                  </MTableRow>
                </>
              )}
            </MTableBody>
          </MTable>
        )}
      </div>
    </AdminDrawer>
  );
}