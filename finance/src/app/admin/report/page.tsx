'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import { Download, Printer } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import {
  fetchDriverReportCash,
  markDeliveriesPaid,
  saveDriverReportCash,
} from './report.service';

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
  driver_id?: number;
  is_paid?: boolean;
  driver?: { id?: number; username: string };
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
  driverId?: number;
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
  const [selectedDriverNames, setSelectedDriverNames] = useState<string[]>([]);
  const [selectedDeliveryIdsInDetail, setSelectedDeliveryIdsInDetail] = useState<number[]>([]);
  const [markingDriversPaid, setMarkingDriversPaid] = useState(false);
  const [markingDetailPaid, setMarkingDetailPaid] = useState(false);
  const [driverCashByName, setDriverCashByName] = useState<Record<string, number>>({});
  const reportDataRef = useRef<ReportRow[]>([]);
  const driverCashByNameRef = useRef<Record<string, number>>({});
  const cashSaveTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const showSalary = selectedStatusIds.includes(3);
  const showDriverSettlement = showSalary;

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

  useEffect(() => {
    reportDataRef.current = reportData;
  }, [reportData]);

  useEffect(() => {
    driverCashByNameRef.current = driverCashByName;
  }, [driverCashByName]);

  useEffect(() => {
    return () => {
      Object.values(cashSaveTimersRef.current).forEach(clearTimeout);
    };
  }, []);

  const getDriverCash = (driverName: string) => Number(driverCashByName[driverName]) || 0;

  const getDriverAccount = (row: ReportRow) => row.difference - getDriverCash(row.driverName);

  const resolveDriverId = (row: ReportRow): number | undefined => {
    if (row.driverId) return row.driverId;
    const match = driverOptions.find((d) => d.username === row.driverName);
    if (!match?.id) return undefined;
    const id = Number(match.id);
    return Number.isFinite(id) ? id : undefined;
  };

  const persistDriverCash = async (driverName: string) => {
    if (!showDriverSettlement || !dateStart || !dateEnd) return;
    const row = reportDataRef.current.find((r) => r.driverName === driverName);
    if (!row) return;
    const driverId = resolveDriverId(row);
    if (!driverId) return;
    const cash = Number(driverCashByNameRef.current[driverName]) || 0;
    try {
      await saveDriverReportCash({
        driver_id: driverId,
        start_date: dateStart,
        end_date: dateEnd,
        cash,
      });
    } catch (error: unknown) {
      console.error(error);
      toast.error(
        error instanceof Error ? error.message : 'Бэлэн дүнг хадгалахад алдаа гарлаа'
      );
    }
  };

  const schedulePersistDriverCash = (driverName: string) => {
    const existing = cashSaveTimersRef.current[driverName];
    if (existing) clearTimeout(existing);
    cashSaveTimersRef.current[driverName] = setTimeout(() => {
      void persistDriverCash(driverName);
    }, 800);
  };

  const setDriverCashForRow = (driverName: string, rawValue: string) => {
    const parsed = rawValue === '' ? 0 : Number(rawValue);
    const cash = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    setDriverCashByName((prev) => {
      const next = { ...prev, [driverName]: cash };
      driverCashByNameRef.current = next;
      return next;
    });
    schedulePersistDriverCash(driverName);
  };

  const flushPersistDriverCash = (driverName: string) => {
    const existing = cashSaveTimersRef.current[driverName];
    if (existing) clearTimeout(existing);
    delete cashSaveTimersRef.current[driverName];
    void persistDriverCash(driverName);
  };

  const toggleDriverSelection = (driverName: string, checked: boolean) => {
    setSelectedDriverNames((prev) =>
      checked ? [...new Set([...prev, driverName])] : prev.filter((n) => n !== driverName)
    );
  };

  const toggleSelectAllDrivers = (checked: boolean) => {
    setSelectedDriverNames(checked ? reportData.map((r) => r.driverName) : []);
  };

  const handleMarkDriversAsSettled = async () => {
    if (selectedDriverNames.length === 0) return;
    const deliveryIds: number[] = [];
    selectedDriverNames.forEach((name) => {
      (driverDeliveriesMap[name] || []).forEach((d) => deliveryIds.push(d.id));
    });
    if (deliveryIds.length === 0) {
      toast.warning('Сонгосон жолоочуудад хүргэлт олдсонгүй');
      return;
    }
    if (!confirm(`${deliveryIds.length} хүргэлтийг тооцоо нийлсэнээр тэмдэглэх үү?`)) return;
    setMarkingDriversPaid(true);
    try {
      await markDeliveriesPaid(deliveryIds, true);
      toast.success(`${deliveryIds.length} хүргэлт тооцоо нийлсэн болж тэмдэглэгдлээ`);
      setSelectedDriverNames([]);
      await loadReportData();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Алдаа гарлаа');
    } finally {
      setMarkingDriversPaid(false);
    }
  };

  const toggleDetailDelivery = (id: number, checked: boolean) => {
    setSelectedDeliveryIdsInDetail((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)
    );
  };

  const toggleSelectAllDetailDeliveries = (checked: boolean) => {
    setSelectedDeliveryIdsInDetail(checked ? detailDeliveries.map((d) => d.id) : []);
  };

  const handleMarkDetailAsSettled = async () => {
    if (selectedDeliveryIdsInDetail.length === 0) return;
    setMarkingDetailPaid(true);
    try {
      await markDeliveriesPaid(selectedDeliveryIdsInDetail, true);
      toast.success(`${selectedDeliveryIdsInDetail.length} хүргэлт тооцоо нийлсэн болж тэмдэглэгдлээ`);
      setSelectedDeliveryIdsInDetail([]);
      await loadReportData({
        preserveDetailDriver: selectedReportRow?.driverName,
      });
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Алдаа гарлаа');
    } finally {
      setMarkingDetailPaid(false);
    }
  };

  const loadReportData = async (opts?: { preserveDetailDriver?: string }) => {
    if (!dateStart || !dateEnd) {
      openNotification('error', 'Огноо сонгоно уу');
      return;
    }

    if (selectedStatusIds.length === 0) {
      openNotification('error', 'Хамгийн багадаа нэг төлөв сонгоно уу');
      return;
    }

    const preserveDetailDriver = opts?.preserveDetailDriver;

    setLoading(true);
    setFetchError(null);
    if (!preserveDetailDriver) {
      setDetailDrawerOpen(false);
      setSelectedReportRow(null);
    }
    setSelectedDriverNames([]);
    setSelectedDeliveryIdsInDetail([]);
    if (!preserveDetailDriver) {
      setDriverCashByName({});
    }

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
          const driverId =
            deliveries[0]?.driver_id ??
            deliveries[0]?.driver?.id ??
            undefined;

          return {
            key: `${selectedStatusIds.join('-')}-${driverName}`,
            dateRange: `${startDate} ~ ${endDate}`,
            driverName,
            driverId: driverId != null ? Number(driverId) : undefined,
            totalDeliveries,
            totalPrice,
            salary,
            difference,
          };
        })
        .sort((a, b) => a.driverName.localeCompare(b.driverName));

      setDriverDeliveriesMap(groupedByDriver);
      setReportData(reportRows);

      if (preserveDetailDriver) {
        const row = reportRows.find((r) => r.driverName === preserveDetailDriver);
        if (row) {
          setSelectedReportRow(row);
          setDetailDrawerOpen(true);
        }
      }

      if (showDriverSettlement) {
        try {
          const cashRows = await fetchDriverReportCash(startDate, endDate);
          const byName: Record<string, number> = {};
          cashRows.forEach((entry) => {
            if (entry.driverName) byName[entry.driverName] = entry.cash;
          });
          setDriverCashByName(byName);
        } catch (cashError) {
          console.error(cashError);
          setDriverCashByName({});
        }
      }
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
    setSelectedDeliveryIdsInDetail([]);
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
        ? ['Огноо', 'Жолооч', 'Нийт хүргэлт', 'Нийт тооцоо', 'Цалин', 'Зөрүү', 'Бэлэн', 'Дансаар']
        : ['Огноо', 'Жолооч', 'Нийт', 'Нийт тооцоо'];

      const cashTotal = reportData.reduce((sum, row) => sum + getDriverCash(row.driverName), 0);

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
                getDriverCash(row.driverName),
                getDriverAccount(row),
              ]
            : [row.dateRange, row.driverName, row.totalDeliveries, row.totalPrice]
        ),
        showSalary
          ? [
              'Нийт',
              '',
              excelTotals.totalDeliveries,
              excelTotals.totalPrice,
              excelTotals.salary,
              excelTotals.difference,
              cashTotal,
              excelTotals.difference - cashTotal,
            ]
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
        <Button type="button" size="sm" disabled={loading} onClick={() => void loadReportData()}>
          {loading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
          Хайх
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={reportData.length === 0} onClick={exportToExcel}>
          <Download className="mr-1 h-4 w-4" />
          Excel татах
        </Button>
        {showDriverSettlement ? (
          <Button
            type="button"
            size="sm"
            disabled={
              loading || markingDriversPaid || selectedDriverNames.length === 0 || reportData.length === 0
            }
            onClick={handleMarkDriversAsSettled}
          >
            {markingDriversPaid ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : null}
            Тооцоо нийлсэнээр тэмдэглэх
          </Button>
        ) : null}
        {fetchError ? <span className="text-sm text-destructive">{fetchError}</span> : null}
      </div>

      {showDriverSettlement && selectedDriverNames.length > 0 ? (
        <p className="report-no-print text-sm text-muted-foreground">
          {selectedDriverNames.length} жолооч сонгогдсон
        </p>
      ) : null}

      {reportData.length > 0 && (
        <p className="report-no-print text-sm text-muted-foreground">
          Жолоочийн мөр дээр дарж дэлгэрэнгүй жагсаалт харах, хэвлэх
        </p>
      )}

      <div className={cn('report-no-print overflow-x-auto', tableCardClass, loading && 'opacity-60')}>
        <MTable>
          <MTableHeader>
            <MTableRow>
              {showDriverSettlement ? (
                <MTableHead className="w-10">
                  <MCheckbox
                    id="select-all-drivers"
                    label=""
                    checked={
                      reportData.length > 0 && selectedDriverNames.length === reportData.length
                    }
                    onCheckedChange={(c) => toggleSelectAllDrivers(c === true)}
                  />
                </MTableHead>
              ) : null}
              <MTableHead>Огноо</MTableHead>
              <MTableHead>Жолооч</MTableHead>
              <MTableHead className="text-right">Нийт хүргэлт</MTableHead>
              <MTableHead className="text-right">Нийт тооцоо</MTableHead>
              {showSalary ? (
                <>
                  <MTableHead className="text-right">Цалин</MTableHead>
                  <MTableHead className="text-right">Зөрүү</MTableHead>
                  <MTableHead className="text-right">Бэлэн</MTableHead>
                  <MTableHead className="text-right">Дансаар</MTableHead>
                </>
              ) : null}
            </MTableRow>
          </MTableHeader>
          <MTableBody>
            {reportData.length === 0 ? (
              <MTableRow>
                <MTableCell
                  colSpan={showSalary ? (showDriverSettlement ? 9 : 8) : 4}
                  className="h-24 text-center text-muted-foreground"
                >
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
                    {showDriverSettlement ? (
                      <MTableCell onClick={(e) => e.stopPropagation()}>
                        <MCheckbox
                          id={`driver-${row.key}`}
                          label=""
                          checked={selectedDriverNames.includes(row.driverName)}
                          onCheckedChange={(c) =>
                            toggleDriverSelection(row.driverName, c === true)
                          }
                        />
                      </MTableCell>
                    ) : null}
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
                        <MTableCell className="min-w-[120px]" onClick={(e) => e.stopPropagation()}>
                          <Input
                            type="number"
                            min={0}
                            step={1}
                            className="h-9 max-w-[130px] ml-auto"
                            value={
                              driverCashByName[row.driverName] === undefined
                                ? ''
                                : String(getDriverCash(row.driverName))
                            }
                            placeholder="0"
                            onChange={(e) => setDriverCashForRow(row.driverName, e.target.value)}
                            onBlur={() => flushPersistDriverCash(row.driverName)}
                          />
                        </MTableCell>
                        <MTableCell className="text-right tabular-nums font-semibold">
                          {getDriverAccount(row).toLocaleString()} ₮
                        </MTableCell>
                      </>
                    ) : null}
                  </MTableRow>
                ))}
                <MTableRow className="bg-muted/40 font-semibold">
                  {showDriverSettlement ? <MTableCell /> : null}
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
                      <MTableCell className="text-right tabular-nums">
                        {reportData
                          .reduce((sum, row) => sum + getDriverCash(row.driverName), 0)
                          .toLocaleString()}{' '}
                        ₮
                      </MTableCell>
                      <MTableCell className="text-right tabular-nums">
                        {(
                          totals.difference -
                          reportData.reduce((sum, row) => sum + getDriverCash(row.driverName), 0)
                        ).toLocaleString()}{' '}
                        ₮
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

            <div className="report-drawer-actions flex flex-wrap items-center justify-end gap-2">
              {showDriverSettlement ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={markingDetailPaid || selectedDeliveryIdsInDetail.length === 0}
                  onClick={handleMarkDetailAsSettled}
                >
                  {markingDetailPaid ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : null}
                  Тооцоо нийлсэнээр тэмдэглэх ({selectedDeliveryIdsInDetail.length})
                </Button>
              ) : null}
              <Button type="button" size="sm" variant="outline" onClick={handlePrintDetail}>
                <Printer className="mr-1 h-4 w-4" />
                Хэвлэх
              </Button>
            </div>

            <div className={cn('overflow-x-auto', tableCardClass)}>
              <MTable>
                <MTableHeader>
                  <MTableRow>
                    {showDriverSettlement ? (
                      <MTableHead className="w-10">
                        <MCheckbox
                          id="detail-select-all"
                          label=""
                          checked={
                            detailDeliveries.length > 0 &&
                            selectedDeliveryIdsInDetail.length === detailDeliveries.length
                          }
                          onCheckedChange={(c) => toggleSelectAllDetailDeliveries(c === true)}
                        />
                      </MTableHead>
                    ) : null}
                    <MTableHead>№</MTableHead>
                    <MTableHead>Харилцагч</MTableHead>
                    <MTableHead>Бараа</MTableHead>
                    <MTableHead>Барааны тоо</MTableHead>
                    <MTableHead>Утас</MTableHead>
                    <MTableHead>Хаяг</MTableHead>
                    <MTableHead>Үнэ</MTableHead>
                    <MTableHead>Төлөв</MTableHead>
                    {showDriverSettlement ? <MTableHead>Тооцоо</MTableHead> : null}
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
                        {showDriverSettlement ? (
                          <MTableCell>
                            <MCheckbox
                              id={`detail-delivery-${record.id}`}
                              label=""
                              checked={selectedDeliveryIdsInDetail.includes(record.id)}
                              onCheckedChange={(c) =>
                                toggleDetailDelivery(record.id, c === true)
                              }
                            />
                          </MTableCell>
                        ) : null}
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
                        {showDriverSettlement ? (
                          <MTableCell>
                            {record.is_paid ? (
                              <Badge className="border-0 bg-emerald-600 font-normal text-white">
                                Тооцоо нийлсэн
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="border-amber-500 bg-amber-50 font-normal text-amber-700"
                              >
                                Нийлээгүй
                              </Badge>
                            )}
                          </MTableCell>
                        ) : null}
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
                    <MTableCell colSpan={showDriverSettlement ? 7 : 6}>Нийт</MTableCell>
                    <MTableCell className="tabular-nums">
                      {detailDeliveries.reduce((sum, d) => sum + Number(d.price), 0).toLocaleString()} ₮
                    </MTableCell>
                    <MTableCell colSpan={showDriverSettlement ? 4 : 3}>
                      {detailDeliveries.length} хүргэлт
                    </MTableCell>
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
