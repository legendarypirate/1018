'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import { Download, Printer } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AdminDrawer } from '@/components/admin';
import {
  MCheckbox,
  MDatepicker,
  MSelect,
  MTable,
  MTableBody,
  MTableCell,
  MTableHead,
  MTableHeader,
  MTableRow,
  tableCardClass,
} from '@/components/custom';
import { Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';

interface Delivery {
  id: number;
  goods?: string;
  number?: string | number;
  phone: string;
  address: string;
  status: number | string;
  price: number;
  comment: string;
  driver_comment?: string;
  driver: { username: string };
  createdAt: string;
  updatedAt: string;
  merchant: { username: string };
  status_name?: {
    status: string;
    color: string;
  };
  delivered_at?: string;
}

interface ReportRow {
  key: string;
  dateRange: string;
  driverName: string;
  totalDeliveries: number;
  totalPrice: number;
  salary: number;
  difference: number;
}

type OptionType = {
  id: string;
  username: string;
};

type StatusOption = {
  id: number;
  status: string;
  color?: string | null;
};

const DEFAULT_STATUS_OPTIONS: StatusOption[] = [
  { id: 3, status: 'Хүргэгдсэн', color: 'green' },
  { id: 4, status: 'Цуцалсан', color: 'red' },
  { id: 5, status: 'Буцаасан', color: 'orange' },
];

const SALARY_PER_DELIVERY = 8000;

const STATUS_FALLBACK: Record<number, { label: string; color: string }> = {
  3: { label: 'Хүргэгдсэн', color: 'green' },
  4: { label: 'Цуцалсан', color: 'red' },
  5: { label: 'Буцаасан', color: 'orange' },
};

const getStatusMeta = (record: Delivery) => {
  const statusId = Number(record.status);
  const fallback = STATUS_FALLBACK[statusId];
  return {
    label: record.status_name?.status || fallback?.label || String(record.status),
    color: record.status_name?.color || fallback?.color || 'default',
  };
};

const STATUS_COLOR_MAP: Record<string, string> = {
  green: '#52c41a',
  red: '#ff4d4f',
  orange: '#fa8c16',
  default: '#8c8c8c',
};

const StatusBadge = ({ record }: { record: Delivery }) => {
  const { label, color } = getStatusMeta(record);
  const bg = color.startsWith('#') ? color : STATUS_COLOR_MAP[color] || STATUS_COLOR_MAP.default;
  return (
    <Badge className="border-0 font-normal text-white" style={{ backgroundColor: bg }}>
      {label}
    </Badge>
  );
};

export default function DeliveryPage() {
  const [loading, setLoading] = useState(false);
  const [selectedStatusIds, setSelectedStatusIds] = useState<number[]>([3]);
  const [reportData, setReportData] = useState<ReportRow[]>([]);
  const [driverDeliveriesMap, setDriverDeliveriesMap] = useState<Record<string, Delivery[]>>({});
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [driverOptions, setDriverOptions] = useState<OptionType[]>([]);
  const [statusOptions, setStatusOptions] = useState<StatusOption[]>(DEFAULT_STATUS_OPTIONS);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');

  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [selectedReportRow, setSelectedReportRow] = useState<ReportRow | null>(null);

  const showSalary = selectedStatusIds.includes(3);

  const openNotification = (type: 'success' | 'error', messageText: string) => {
    if (type === 'success') toast.success(messageText);
    else toast.error(messageText);
  };

  useEffect(() => {
    document.title = 'Тайлан харах';

    const fetchFilterOptions = async () => {
      setLoadingOptions(true);
      try {
        const [driversResponse, statusesResponse] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/user/drivers`),
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/status`),
        ]);
        const [driversResult, statusesResult] = await Promise.all([
          driversResponse.json(),
          statusesResponse.json(),
        ]);

        if (driversResult.success && Array.isArray(driversResult.data)) {
          setDriverOptions(driversResult.data);
        } else {
          setDriverOptions([]);
        }

        if (statusesResult.success && Array.isArray(statusesResult.data)) {
          setStatusOptions(
            statusesResult.data.filter((status: StatusOption) => ![1, 2].includes(Number(status.id)))
          );
        }
      } catch (error) {
        console.error('Fetch error:', error);
        setDriverOptions([]);
      } finally {
        setLoadingOptions(false);
      }
    };

    fetchFilterOptions();
  }, []);

  const loadReportData = async () => {
    if (!dateStart || !dateEnd) {
      openNotification('error', 'Огноо сонгоно уу');
      return;
    }

    if (selectedStatusIds.length === 0) {
      openNotification('error', 'Хамгийн багадаа нэг төлөв сонгоно уу');
      return;
    }

    setLoading(true);
    setFetchError(null);
    setDetailDrawerOpen(false);
    setSelectedReportRow(null);

    try {
      const startDate = dateStart;
      const endDate = dateEnd;

      let deliveryUrl =
        `${process.env.NEXT_PUBLIC_API_URL}/api/delivery/findAllWithDate` +
        `?page=1&limit=10000&startDate=${startDate}&endDate=${endDate}` +
        `&statusIds=${selectedStatusIds.join(',')}`;

      if (selectedDriverId) {
        deliveryUrl += `&driverId=${selectedDriverId}`;
      }

      const deliveryRes = await fetch(deliveryUrl);
      if (!deliveryRes.ok) throw new Error(`Delivery API error: ${deliveryRes.status}`);

      const deliveryData = await deliveryRes.json();

      if (!deliveryData.success || !Array.isArray(deliveryData.data)) {
        throw new Error('Invalid delivery data format');
      }

      const filteredDeliveries = deliveryData.data.filter((d: Delivery) =>
        selectedStatusIds.includes(Number(d.status))
      );

      const groupedByDriver: Record<string, Delivery[]> = {};
      filteredDeliveries.forEach((delivery: Delivery) => {
        const driverName = delivery.driver?.username || 'No Driver';
        if (!groupedByDriver[driverName]) {
          groupedByDriver[driverName] = [];
        }
        groupedByDriver[driverName].push(delivery);
      });

      const reportRows: ReportRow[] = Object.entries(groupedByDriver)
        .map(([driverName, deliveries]) => {
          const totalDeliveries = deliveries.length;
          const totalPrice = deliveries.reduce(
            (sum, d) => sum + parseFloat(d.price.toString()),
            0
          );
          const deliveredCount = deliveries.filter((d) => Number(d.status) === 3).length;
          const salary = showSalary ? deliveredCount * SALARY_PER_DELIVERY : 0;
          const difference = showSalary ? totalPrice - salary : 0;

          return {
            key: `${selectedStatusIds.join('-')}-${driverName}`,
            dateRange: `${startDate} ~ ${endDate}`,
            driverName,
            totalDeliveries,
            totalPrice,
            salary,
            difference,
          };
        })
        .sort((a, b) => a.driverName.localeCompare(b.driverName));

      setDriverDeliveriesMap(groupedByDriver);
      setReportData(reportRows);
    } catch (error: any) {
      console.error('Error loading report data:', error);
      setFetchError(error.message || 'Failed to load report data');
      openNotification('error', `Алдаа гарлаа: ${error.message || 'Unknown error'}`);
      setReportData([]);
      setDriverDeliveriesMap({});
    } finally {
      setLoading(false);
    }
  };

  const toggleStatusId = (id: number, checked: boolean) => {
    setSelectedStatusIds((prev) => {
      const next = checked ? [...prev, id] : prev.filter((x) => x !== id);
      if (next.length === 0) return prev;
      return next;
    });
    setReportData([]);
    setDriverDeliveriesMap({});
    setDetailDrawerOpen(false);
    setSelectedReportRow(null);
  };

  const handleRowClick = (record: ReportRow) => {
    setSelectedReportRow(record);
    setDetailDrawerOpen(true);
  };

  const handlePrintDetail = () => {
    window.print();
  };

  const detailDeliveries = useMemo(() => {
    if (!selectedReportRow) return [];
    return driverDeliveriesMap[selectedReportRow.driverName] || [];
  }, [selectedReportRow, driverDeliveriesMap]);

  const statusMetaById = useMemo(
    () =>
      statusOptions.reduce<Record<number, { label: string; color: string }>>(
        (result, status) => {
          result[status.id] = {
            label: status.status,
            color: status.color || 'default',
          };
          return result;
        },
        { ...STATUS_FALLBACK }
      ),
    [statusOptions]
  );

  const exportToExcel = () => {
    if (reportData.length === 0) {
      openNotification('error', 'Экспортлох өгөгдөл байхгүй байна');
      return;
    }

    try {
      const excelTotals = reportData.reduce(
        (acc, row) => {
          acc.totalDeliveries += row.totalDeliveries;
          acc.totalPrice += row.totalPrice;
          acc.salary += row.salary;
          acc.difference += row.difference;
          return acc;
        },
        { totalDeliveries: 0, totalPrice: 0, salary: 0, difference: 0 }
      );

      const headers = showSalary
        ? ['Огноо', 'Жолооч', 'Нийт хүргэлт', 'Нийт тооцоо', 'Цалин', 'Зөрүү']
        : ['Огноо', 'Жолооч', 'Нийт', 'Нийт тооцоо'];

      const excelData = [
        headers,
        ...reportData.map((row) =>
          showSalary
            ? [
                row.dateRange,
                row.driverName,
                row.totalDeliveries,
                row.totalPrice,
                row.salary,
                row.difference,
              ]
            : [row.dateRange, row.driverName, row.totalDeliveries, row.totalPrice]
        ),
        showSalary
          ? ['Нийт', '', excelTotals.totalDeliveries, excelTotals.totalPrice, excelTotals.salary, excelTotals.difference]
          : ['Нийт', '', excelTotals.totalDeliveries, excelTotals.totalPrice],
      ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(excelData);
      XLSX.utils.book_append_sheet(wb, ws, 'Report');

      const filename = `Report_${dateStart}_${dateEnd}.xlsx`;

      XLSX.writeFile(wb, filename);
      openNotification('success', 'Excel файл амжилттай экспортлогдлоо');
    } catch (error) {
      console.error('Excel export error:', error);
      openNotification('error', 'Excel файл экспортлоход алдаа гарлаа');
    }
  };

  const totals = reportData.reduce(
    (acc, row) => {
      acc.totalDeliveries += row.totalDeliveries;
      acc.totalPrice += row.totalPrice;
      acc.salary += row.salary;
      acc.difference += row.difference;
      return acc;
    },
    { totalDeliveries: 0, totalPrice: 0, salary: 0, difference: 0 }
  );

  return (
    <div className="report-print-root space-y-4 p-6">
      <style>{`
        @media print {
          .report-no-print { display: none !important; }
          .report-print-root { padding: 0 !important; background: #fff !important; }
          .report-detail-print-area table { font-size: 10px; }
          .report-detail-print-area th,
          .report-detail-print-area td { padding: 3px 6px !important; }
          @page { size: A4 landscape; margin: 10mm; }
        }
      `}</style>

      <h1 className="report-no-print text-2xl font-bold">Тайлан</h1>

      <div className="report-no-print flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {statusOptions.map((status) => (
            <MCheckbox
              key={status.id}
              id={`status-${status.id}`}
              label={status.status}
              checked={selectedStatusIds.includes(status.id)}
              onCheckedChange={(c) => toggleStatusId(status.id, c)}
            />
          ))}
        </div>
        <MDatepicker value={dateStart || undefined} onChange={setDateStart} placeholder="Эхлэх" />
        <MDatepicker value={dateEnd || undefined} onChange={setDateEnd} placeholder="Дуусах" />
        <MSelect
          className="w-[200px]"
          allowClear
          value={selectedDriverId}
          onValueChange={setSelectedDriverId}
          placeholder="Бүх жолооч"
          disabled={loadingOptions}
          options={driverOptions.map((o) => ({ value: o.id, label: o.username }))}
        />
        <Button type="button" size="sm" disabled={loading} onClick={loadReportData}>
          {loading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
          Хайх
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={reportData.length === 0} onClick={exportToExcel}>
          <Download className="mr-1 h-4 w-4" />
          Excel татах
        </Button>
        {fetchError ? <span className="text-sm text-destructive">{fetchError}</span> : null}
      </div>

      {reportData.length > 0 && (
        <p className="report-no-print text-sm text-muted-foreground">
          Жолоочийн мөр дээр дарж дэлгэрэнгүй жагсаалт харах, хэвлэх
        </p>
      )}

      <div className={cn('report-no-print overflow-x-auto', tableCardClass, loading && 'opacity-60')}>
        <MTable>
          <MTableHeader>
            <MTableRow>
              <MTableHead>Огноо</MTableHead>
              <MTableHead>Жолооч</MTableHead>
              <MTableHead className="text-right">Нийт хүргэлт</MTableHead>
              <MTableHead className="text-right">Нийт тооцоо</MTableHead>
              {showSalary ? (
                <>
                  <MTableHead className="text-right">Цалин</MTableHead>
                  <MTableHead className="text-right">Зөрүү</MTableHead>
                </>
              ) : null}
            </MTableRow>
          </MTableHeader>
          <MTableBody>
            {reportData.length === 0 ? (
              <MTableRow>
                <MTableCell colSpan={showSalary ? 6 : 4} className="h-24 text-center text-muted-foreground">
                  Тайлан байхгүй байна
                </MTableCell>
              </MTableRow>
            ) : (
              <>
                {reportData.map((row) => (
                  <MTableRow
                    key={row.key}
                    className="cursor-pointer hover:bg-muted/40"
                    onClick={() => handleRowClick(row)}
                  >
                    <MTableCell>{row.dateRange}</MTableCell>
                    <MTableCell className="font-medium text-primary">{row.driverName}</MTableCell>
                    <MTableCell className="text-right tabular-nums">
                      {row.totalDeliveries.toLocaleString()}
                    </MTableCell>
                    <MTableCell className="text-right tabular-nums">
                      {row.totalPrice.toLocaleString()} ₮
                    </MTableCell>
                    {showSalary ? (
                      <>
                        <MTableCell className="text-right tabular-nums">
                          {row.salary.toLocaleString()} ₮
                        </MTableCell>
                        <MTableCell className="text-right tabular-nums">
                          {row.difference.toLocaleString()} ₮
                        </MTableCell>
                      </>
                    ) : null}
                  </MTableRow>
                ))}
                <MTableRow className="bg-muted/40 font-semibold">
                  <MTableCell>Нийт</MTableCell>
                  <MTableCell />
                  <MTableCell className="text-right tabular-nums">
                    {totals.totalDeliveries.toLocaleString()}
                  </MTableCell>
                  <MTableCell className="text-right tabular-nums">
                    {totals.totalPrice.toLocaleString()} ₮
                  </MTableCell>
                  {showSalary ? (
                    <>
                      <MTableCell className="text-right tabular-nums">
                        {totals.salary.toLocaleString()} ₮
                      </MTableCell>
                      <MTableCell className="text-right tabular-nums">
                        {totals.difference.toLocaleString()} ₮
                      </MTableCell>
                    </>
                  ) : null}
                </MTableRow>
              </>
            )}
          </MTableBody>
        </MTable>
      </div>

      <AdminDrawer
        open={detailDrawerOpen}
        onClose={() => {
          setDetailDrawerOpen(false);
          setSelectedReportRow(null);
        }}
        title={
          selectedReportRow
            ? `${selectedReportRow.driverName} — дэлгэрэнгүй (${selectedReportRow.totalDeliveries})`
            : 'Дэлгэрэнгүй хүргэлт'
        }
        widthClass="w-[min(100vw,88%)] sm:max-w-[88vw]"
      >
        {selectedReportRow ? (
          <div className="report-detail-print-area space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">Төлөв:</span>
                {selectedStatusIds.map((id) => {
                  const meta = statusMetaById[id];
                  const bg =
                    meta?.color?.startsWith('#')
                      ? meta.color
                      : STATUS_COLOR_MAP[meta?.color || 'default'];
                  return (
                    <Badge key={id} className="border-0 text-white" style={{ backgroundColor: bg }}>
                      {meta?.label || id}
                    </Badge>
                  );
                })}
              </div>
              <p>
                <span className="font-semibold">Жолооч:</span> {selectedReportRow.driverName}
              </p>
              <p>
                <span className="font-semibold">Хугацаа:</span> {selectedReportRow.dateRange}
              </p>
              <p>
                <span className="font-semibold">Нийт:</span>{' '}
                {selectedReportRow.totalDeliveries.toLocaleString()}
                {' · '}
                <span className="font-semibold">Нийт тооцоо:</span>{' '}
                {selectedReportRow.totalPrice.toLocaleString()} ₮
                {showSalary ? (
                  <>
                    {' · '}
                    <span className="font-semibold">Цалин:</span>{' '}
                    {selectedReportRow.salary.toLocaleString()} ₮
                    {' · '}
                    <span className="font-semibold">Зөрүү:</span>{' '}
                    {selectedReportRow.difference.toLocaleString()} ₮
                  </>
                ) : null}
              </p>
              <p className="text-muted-foreground">Хэвлэсэн: {dayjs().format('YYYY-MM-DD HH:mm')}</p>
            </div>

            <div className="report-drawer-actions text-right">
              <Button type="button" size="sm" onClick={handlePrintDetail}>
                <Printer className="mr-1 h-4 w-4" />
                Хэвлэх
              </Button>
            </div>

            <div className={cn('overflow-x-auto', tableCardClass)}>
              <MTable>
                <MTableHeader>
                  <MTableRow>
                    <MTableHead>№</MTableHead>
                    <MTableHead>Харилцагч</MTableHead>
                    <MTableHead>Бараа</MTableHead>
                    <MTableHead>Барааны тоо</MTableHead>
                    <MTableHead>Утас</MTableHead>
                    <MTableHead>Хаяг</MTableHead>
                    <MTableHead>Үнэ</MTableHead>
                    <MTableHead>Төлөв</MTableHead>
                    <MTableHead>Огноо</MTableHead>
                    <MTableHead>Тайлбар</MTableHead>
                  </MTableRow>
                </MTableHeader>
                <MTableBody>
                  {detailDeliveries.map((record, index) => {
                    const value =
                      Number(record.status) === 3 ? record.delivered_at : record.updatedAt;
                    return (
                      <MTableRow key={record.id}>
                        <MTableCell>{index + 1}</MTableCell>
                        <MTableCell>{record.merchant?.username || '—'}</MTableCell>
                        <MTableCell>{record.goods || '—'}</MTableCell>
                        <MTableCell>
                          {record.number === null || record.number === undefined || record.number === ''
                            ? '—'
                            : record.number}
                        </MTableCell>
                        <MTableCell>{record.phone}</MTableCell>
                        <MTableCell className="max-w-[200px] whitespace-normal break-words">
                          {record.address || '—'}
                        </MTableCell>
                        <MTableCell className="tabular-nums">
                          {Number(record.price).toLocaleString()} ₮
                        </MTableCell>
                        <MTableCell>
                          <StatusBadge record={record} />
                        </MTableCell>
                        <MTableCell>
                          {value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '—'}
                        </MTableCell>
                        <MTableCell className="max-w-[160px] whitespace-normal break-words">
                          {record.driver_comment || record.comment || '—'}
                        </MTableCell>
                      </MTableRow>
                    );
                  })}
                  <MTableRow className="bg-muted/40 font-semibold">
                    <MTableCell colSpan={6}>Нийт</MTableCell>
                    <MTableCell className="tabular-nums">
                      {detailDeliveries.reduce((sum, d) => sum + Number(d.price), 0).toLocaleString()} ₮
                    </MTableCell>
                    <MTableCell colSpan={3}>{detailDeliveries.length} хүргэлт</MTableCell>
                  </MTableRow>
                </MTableBody>
              </MTable>
            </div>
          </div>
        ) : null}
      </AdminDrawer>
    </div>
  );
}
