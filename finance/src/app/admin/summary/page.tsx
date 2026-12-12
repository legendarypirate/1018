'use client';

import React, { useState, useEffect } from 'react';
import dayjs from 'dayjs';
import { Printer, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { MDatepicker, MSelect } from '@/components/custom';
import {
  MTable,
  MTableBody,
  MTableCell,
  MTableHead,
  MTableHeader,
  MTableRow,
  tableCardClass,
  cardClass,
} from '@/components/custom';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';

dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);

// Status interface
interface StatusType {
  id: number;
  status: string;
  color: string;
}

// Goods report data structure
interface GoodsReport {
  goodsName: string;
  totalNumber: number;
  statusCounts: { [statusId: number]: number };
  totalDeliveries: number;
}

// Driver report data structure
interface DriverGoodsReport {
  driverId: number;
  driverName: string;
  goods: GoodsReport[];
  statuses: StatusType[];
}

type OptionType = {
  id: string;
  username: string;
};

export default function DriverReportPage() {
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [driverOptions, setDriverOptions] = useState<OptionType[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState<DriverGoodsReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Get user data from localStorage
  const [userRole, setUserRole] = useState<number | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);

  // Initialize user data from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      document.title = 'Жолоочийн барааны тайлан';
      const userData = localStorage.getItem('user');
      const role = localStorage.getItem('role');
      
      if (userData) {
        const user = JSON.parse(userData);
        setUserRole(user.role);
        setUserId(user.id.toString());
        setUsername(user.username);
        
        // If user is driver (role 3), automatically set driver ID
        if (user.role === 3) {
          setSelectedDriverId(user.id.toString());
        }
      } else if (role) {
        setUserRole(parseInt(role));
      }
    }
  }, []);

  // Fetch driver options
  useEffect(() => {
    if (userRole === 3) {
      // Skip fetching if user is a driver
      return;
    }

    const fetchDrivers = async () => {
      setLoadingOptions(true);
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/user/drivers`);
        const result = await response.json();
        if (result.success && Array.isArray(result.data)) {
          setDriverOptions(result.data);
        } else {
          setDriverOptions([]);
        }
      } catch (error) {
        console.error('Fetch error:', error);
        setDriverOptions([]);
      } finally {
        setLoadingOptions(false);
      }
    };

    fetchDrivers();
  }, [userRole]);

  // Fetch driver goods report using new backend endpoint
  const fetchDriverReport = async (driverId: string, startDate: string, endDate: string) => {
    setLoading(true);
    setError(null);
    
    try {
      const query = new URLSearchParams({
        driver_id: driverId,
        start_date: startDate,
        end_date: endDate,
      }).toString();

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/report/driver-goods?${query}`);
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to fetch driver goods report.');
      }

      setReportData(result.data);
    } catch (error: any) {
      setError(`Алдаа: ${error.message || error}`);
      setReportData(null);
    } finally {
      setLoading(false);
    }
  };

  // Handle date range change
  const onDateStartChange = (ymd: string) => {
    setDateStart(ymd);
    if (ymd && dateEnd && selectedDriverId) {
      void fetchDriverReport(selectedDriverId, ymd, dateEnd);
    } else {
      setReportData(null);
    }
  };

  const onDateEndChange = (ymd: string) => {
    setDateEnd(ymd);
    if (dateStart && ymd && selectedDriverId) {
      void fetchDriverReport(selectedDriverId, dateStart, ymd);
    } else {
      setReportData(null);
    }
  };

  // Handle driver selection change
  const handleDriverChange = (value: string | null) => {
    setSelectedDriverId(value);
    if (value && dateStart && dateEnd) {
      void fetchDriverReport(value, dateStart, dateEnd);
    } else {
      setReportData(null);
    }
  };

  // Helper function to convert color names to hex codes
  const getStatusColor = (colorName: string): string => {
    const colorMap: { [key: string]: string } = {
      'orange': '#fa8c16',
      'blue': '#1890ff',
      'green': '#52c41a',
      'red': '#ff4d4f',
      'brown': '#8b4513',
      'purple': '#722ed1',
      'cyan': '#13c2c2',
      'teal': '#20b2aa',
      'violet': '#8b5cf6',
    };
    return colorMap[colorName] || '#000000';
  };

  // Calculate totals
  const calculateTotals = (goods: GoodsReport[], statuses: StatusType[]) => {
    const totals = {
      totalNumber: 0,
      totalDeliveries: 0,
      statusTotals: {} as { [statusId: number]: number },
    };

    // Initialize status totals
    statuses.forEach((s) => {
      totals.statusTotals[s.id] = 0;
    });

    goods.forEach((item) => {
      totals.totalNumber += item.totalNumber;
      totals.totalDeliveries += item.totalDeliveries;
      statuses.forEach((s) => {
        totals.statusTotals[s.id] += item.statusCounts[s.id] || 0;
      });
    });

    return totals;
  };

  // Check if filters are ready
  const hasFilters = selectedDriverId && dateStart && dateEnd;
  const showFilters = userRole !== 3 || (userRole === 3 && selectedDriverId);

  const handlePrint = () => {
    if (!reportData) return;
    window.print();
  };

  const dateRangeLabel =
    dateStart && dateEnd ? `${dateStart} — ${dateEnd}` : '';

  const totalsRow =
    reportData && hasFilters
      ? calculateTotals(reportData.goods, reportData.statuses)
      : null;

  return (
    <div className="summary-print-root min-h-screen space-y-6 bg-muted/30 p-6">
      <style>{`
        @media print {
          .summary-no-print { display: none !important; }
          .summary-print-root { padding: 0 !important; min-height: auto !important; background: #fff !important; }
          .summary-print-area table { font-size: 11px; }
          .summary-print-only { display: block !important; }
          @page { size: A4 landscape; margin: 12mm; }
        }
        .summary-print-only { display: none; }
      `}</style>

      <div className={cn('summary-no-print', cardClass, 'p-4')}>
        <h1 className="text-xl font-semibold">Жолоочийн барааны тайлан</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Энэ хуудас нь жолоочийн хүргэлтийн барааны тоо, төлөвийн дагуух тайланг харуулна. Огнооны
          шүүлт нь хүргэлт үүссэн огноо (createdAt) дээр суурилна.
        </p>
      </div>

      {showFilters ? (
        <div className={cn('summary-no-print', cardClass, 'p-4')}>
          <div className="flex flex-wrap items-center gap-3">
            {userRole !== 3 ? (
              <MSelect
                className="w-[200px]"
                allowClear
                value={selectedDriverId}
                onValueChange={(v) => handleDriverChange(v)}
                placeholder="Жолооч сонгох"
                disabled={loadingOptions}
                options={driverOptions.map((o) => ({ value: o.id, label: o.username }))}
              />
            ) : (
              <div className="min-w-[200px] rounded-md border border-border bg-muted px-3 py-2 text-sm">
                <div className="font-semibold">Жолооч:</div>
                <div>{username || 'Loading...'}</div>
              </div>
            )}
            {selectedDriverId ? (
              <>
                <MDatepicker value={dateStart || undefined} onChange={onDateStartChange} placeholder="Эхлэх" />
                <MDatepicker value={dateEnd || undefined} onChange={onDateEndChange} placeholder="Дуусах" />
              </>
            ) : null}
            {loading ? <Loader2 className="h-5 w-5 animate-spin text-neon" /> : null}
          </div>
        </div>
      ) : null}

      {error ? (
        <div className={cn('summary-no-print border-destructive/40', cardClass, 'p-4')}>
          <div className="flex items-start justify-between gap-2 text-sm text-destructive">
            <span>{error}</span>
            <Button type="button" size="sm" variant="ghost" onClick={() => setError(null)}>
              Хаах
            </Button>
          </div>
        </div>
      ) : null}

      {reportData && hasFilters && totalsRow ? (
        <div className="summary-print-area space-y-4">
          <div className="summary-print-only space-y-1 text-sm">
            <h2 className="text-lg font-semibold">Жолоочийн барааны тайлан</h2>
            <p>Жолооч: {reportData.driverName}</p>
            <p>Хугацаа: {dateRangeLabel}</p>
            <p>Хэвлэсэн: {dayjs().format('YYYY-MM-DD HH:mm')}</p>
          </div>

          <div className="summary-no-print text-right">
            <Button type="button" size="sm" onClick={handlePrint}>
              <Printer className="mr-1 h-4 w-4" />
              Хэвлэх
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className={cn(cardClass, 'p-4')}>
              <p className="text-xs text-muted-foreground">Нийт барааны тоо</p>
              <p className="mt-2 text-2xl font-semibold text-primary tabular-nums">
                {totalsRow.totalNumber.toLocaleString()}
              </p>
            </div>
            <div className={cn(cardClass, 'p-4')}>
              <p className="text-xs text-muted-foreground">Нийт хүргэлт</p>
              <p className="mt-2 text-2xl font-semibold text-green-600 tabular-nums dark:text-green-400">
                {totalsRow.totalDeliveries.toLocaleString()}
              </p>
            </div>
          </div>

          <div className={cn(cardClass, 'overflow-hidden')}>
            <div className="border-b border-[color:var(--table-row-line)] px-4 py-3">
              <h2 className="text-base font-semibold">
                {reportData.driverName} - Барааны тайлан ({dateRangeLabel})
              </h2>
            </div>
            <div className="overflow-x-auto p-0">
              <div className={cn(tableCardClass, 'border-0')}>
                <MTable>
                  <MTableHeader>
                    <MTableRow>
                      <MTableHead>Барааны нэр</MTableHead>
                      <MTableHead className="text-right">Нийт тоо</MTableHead>
                      {reportData.statuses.map((status) => (
                        <MTableHead key={status.id} className="text-right">
                          {status.status}
                        </MTableHead>
                      ))}
                      <MTableHead className="text-right">Нийт хүргэлт</MTableHead>
                    </MTableRow>
                  </MTableHeader>
                  <MTableBody>
                    {reportData.goods.map((item) => (
                      <MTableRow key={item.goodsName}>
                        <MTableCell>{item.goodsName}</MTableCell>
                        <MTableCell className="text-right tabular-nums">
                          {item.totalNumber.toLocaleString()}
                        </MTableCell>
                        {reportData.statuses.map((status) => (
                          <MTableCell key={status.id} className="text-right font-semibold tabular-nums">
                            <span style={{ color: getStatusColor(status.color) }}>
                              {item.statusCounts[status.id] || 0}
                            </span>
                          </MTableCell>
                        ))}
                        <MTableCell className="text-right font-semibold tabular-nums">
                          {item.totalDeliveries}
                        </MTableCell>
                      </MTableRow>
                    ))}
                    <MTableRow className="bg-muted/40 font-semibold">
                      <MTableCell>Нийт</MTableCell>
                      <MTableCell className="text-right tabular-nums">
                        {totalsRow.totalNumber.toLocaleString()}
                      </MTableCell>
                      {reportData.statuses.map((status) => (
                        <MTableCell key={status.id} className="text-right tabular-nums">
                          <span style={{ color: getStatusColor(status.color) }}>
                            {totalsRow.statusTotals[status.id] || 0}
                          </span>
                        </MTableCell>
                      ))}
                      <MTableCell className="text-right tabular-nums">{totalsRow.totalDeliveries}</MTableCell>
                    </MTableRow>
                  </MTableBody>
                </MTable>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {!loading && !reportData && hasFilters && !error ? (
        <div className={cn('summary-no-print py-10 text-center text-muted-foreground', cardClass)}>
          Сонгосон хугацаанд мэдээлэл олдсонгүй
        </div>
      ) : null}

      {!hasFilters && !loading ? (
        <div className={cn('summary-no-print py-10 text-center text-muted-foreground', cardClass)}>
          {userRole === 3 ? 'Огноо сонгоно уу' : 'Жолооч болон огноо сонгоно уу'}
        </div>
      ) : null}
    </div>
  );
}
