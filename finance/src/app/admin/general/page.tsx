'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import dayjs, { Dayjs } from 'dayjs';
import { Download, Mail, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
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
  cardClass,
} from '@/components/custom';
import { Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';

const DRIVER_FEE = 8000;
const MERCHANT_FEE = 7000;
const ORDER_FEE = 5000;

type ReportType = 'driver' | 'now' | 'later' | 'merchant';

interface UserOption {
  id: number;
  username: string;
  email?: string | null;
}

interface Delivery {
  id: number;
  merchant_id?: number;
  driver_id?: number | null;
  phone: string;
  address: string;
  price: number | string;
  status: number | string;
  createdAt: string;
  updatedAt?: string;
  delivered_at?: string;
  merchant?: {
    username?: string;
    report_price?: number;
  };
  driver?: {
    username?: string;
  };
  status_name?: {
    status?: string;
  };
}

interface Order {
  id: number;
  merchant_id?: number;
  driver_id?: number | null;
  status: number | string;
  merchant?: { username?: string };
  driver?: { username?: string };
}

interface ReportRow {
  key: string;
  dateRange: string;
  name: string;
  merchantId?: number;
  email?: string;
  totalDeliveries: number;
  deliveredDeliveries: number;
  status5Deliveries: number;
  orderCount: number;
  totalPrice: number;
  salary: number;
}

interface StoredUser {
  id?: number;
  username?: string;
  role?: number;
  role_id?: number;
}

const money = (value: number) => `${Math.round(value).toLocaleString()} ₮`;

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Тодорхойгүй алдаа';

const getAuthHeaders = (): Record<string, string> => {
  const token =
    typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export default function ReportPage() {
  const [loading, setLoading] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [reportData, setReportData] = useState<ReportRow[]>([]);
  const [deliveriesByMerchantId, setDeliveriesByMerchantId] = useState<
    Record<number, Delivery[]>
  >({});

  const [user, setUser] = useState<StoredUser | null>(null);
  const [userLoaded, setUserLoaded] = useState(false);
  const [drivers, setDrivers] = useState<UserOption[]>([]);
  const [merchants, setMerchants] = useState<UserOption[]>([]);
  const [reportType, setReportType] = useState<ReportType>('driver');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedMerchantIds, setSelectedMerchantIds] = useState<number[]>([]);
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs(),
    dayjs(),
  ]);

  const isCustomer = user?.role === 2 || user?.role_id === 2;
  const effectiveType: ReportType = isCustomer ? 'merchant' : reportType;
  const isMerchantReport = !isCustomer && effectiveType !== 'driver';

  const notify = (type: 'success' | 'error' | 'warning', description: string) => {
    if (type === 'success') toast.success(description);
    else if (type === 'warning') toast.warning(description);
    else toast.error(description);
  };

  useEffect(() => {
    document.title = 'Ерөнхий тайлан';
    try {
      const stored = localStorage.getItem('user');
      setUser(stored ? JSON.parse(stored) : {});
    } catch {
      setUser({});
    } finally {
      setUserLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!userLoaded || isCustomer) return;

    const loadOptions = async () => {
      try {
        const headers = getAuthHeaders();
        const [driverResponse, merchantResponse] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/user/drivers`, {
            headers,
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/user/merchant`, {
            headers,
          }),
        ]);
        const [driverResult, merchantResult] = await Promise.all([
          driverResponse.json(),
          merchantResponse.json(),
        ]);
        setDrivers(
          driverResult.success && Array.isArray(driverResult.data)
            ? driverResult.data
            : []
        );
        setMerchants(
          merchantResult.success && Array.isArray(merchantResult.data)
            ? merchantResult.data
            : []
        );
      } catch (error) {
        console.error('Report filter options error:', error);
        notify('error', 'Жолооч, харилцагчийн мэдээлэл ачаалсангүй');
      }
    };

    void loadOptions();
  }, [isCustomer, userLoaded]);

  useEffect(() => {
    setSelectedId(null);
    setSelectedMerchantIds([]);
    setReportData([]);
  }, [reportType]);

  const loadReportData = async () => {
    if (!dateRange[0] || !dateRange[1]) {
      notify('warning', 'Огноо сонгоно уу');
      return;
    }

    setLoading(true);
    setSelectedMerchantIds([]);
    try {
      const startDate = dateRange[0].format('YYYY-MM-DD');
      const endDate = dateRange[1].format('YYYY-MM-DD');
      const merchantId =
        isCustomer && user?.id
          ? user.id
          : effectiveType !== 'driver'
            ? selectedId
            : null;
      const driverId = effectiveType === 'driver' ? selectedId : null;

      const deliveryParams = new URLSearchParams({
        page: '1',
        limit: '10000',
        startDate,
        endDate,
        statusIds: '3,5',
      });
      if (merchantId) deliveryParams.set('merchantId', String(merchantId));
      if (driverId) deliveryParams.set('driverId', String(driverId));

      const orderParams = new URLSearchParams({
        page: '1',
        limit: '10000',
        start_date: startDate,
        end_date: endDate,
        status_ids: '3',
      });
      if (merchantId) orderParams.set('merchant_id', String(merchantId));
      if (driverId) orderParams.set('driver_id', String(driverId));

      const headers = getAuthHeaders();
      const [deliveryResponse, orderResponse] = await Promise.all([
        fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/delivery/findAllWithDate?${deliveryParams}`,
          { headers }
        ),
        fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/order?${orderParams}`,
          { headers }
        ),
      ]);

      const [deliveryResult, orderResult] = await Promise.all([
        deliveryResponse.json(),
        orderResponse.json(),
      ]);

      if (!deliveryResponse.ok || !deliveryResult.success) {
        throw new Error(
          deliveryResult.message || 'Хүргэлтийн мэдээлэл ачаалсангүй'
        );
      }
      if (!orderResponse.ok || !orderResult.success) {
        throw new Error(
          orderResult.message || 'Захиалгын мэдээлэл ачаалсангүй'
        );
      }

      const deliveries: Delivery[] = Array.isArray(deliveryResult.data)
        ? deliveryResult.data
        : [];
      const orders: Order[] = Array.isArray(orderResult.data)
        ? orderResult.data
        : [];

      const getDeliveryKey = (delivery: Delivery) =>
        effectiveType === 'driver'
          ? String(delivery.driver_id ?? delivery.driver?.username ?? 'none')
          : String(delivery.merchant_id ?? delivery.merchant?.username ?? 'none');
      const getOrderKey = (order: Order) =>
        effectiveType === 'driver'
          ? String(order.driver_id ?? order.driver?.username ?? 'none')
          : String(order.merchant_id ?? order.merchant?.username ?? 'none');

      const deliveredGroups: Record<string, Delivery[]> = {};
      const status5Groups: Record<string, Delivery[]> = {};
      const orderGroups: Record<string, Order[]> = {};

      deliveries.forEach((delivery) => {
        const status = Number(delivery.status);
        const target = status === 3 ? deliveredGroups : status5Groups;
        const key = getDeliveryKey(delivery);
        (target[key] ||= []).push(delivery);
      });
      orders
        .filter((order) => Number(order.status) === 3)
        .forEach((order) => {
          const key = getOrderKey(order);
          (orderGroups[key] ||= []).push(order);
        });

      let keys = Array.from(
        new Set([
          ...Object.keys(deliveredGroups),
          ...Object.keys(status5Groups),
          ...Object.keys(orderGroups),
        ])
      );

      if (!isCustomer && (effectiveType === 'now' || effectiveType === 'later')) {
        keys = keys.filter((key) => {
          const delivered = deliveredGroups[key] || [];
          const totalPrice = delivered.reduce(
            (sum, item) => sum + Number(item.price || 0),
            0
          );
          const fee =
            delivered[0]?.merchant?.report_price || MERCHANT_FEE;
          const difference = totalPrice - delivered.length * fee;
          return effectiveType === 'now'
            ? difference >= 0
            : difference < 0;
        });
      }

      const rows = keys
        .map((key): ReportRow => {
          const delivered = deliveredGroups[key] || [];
          const status5 = status5Groups[key] || [];
          const groupedOrders = orderGroups[key] || [];
          const sampleDelivery = delivered[0] || status5[0];
          const sampleOrder = groupedOrders[0];
          const merchantId =
            sampleDelivery?.merchant_id ?? sampleOrder?.merchant_id;
          const merchant = merchants.find(
            (item) => item.id === Number(merchantId)
          );
          const name =
            effectiveType === 'driver'
              ? sampleDelivery?.driver?.username ||
                sampleOrder?.driver?.username ||
                'Жолоочгүй'
              : isCustomer
                ? user?.username || sampleDelivery?.merchant?.username || '—'
                : merchant?.username ||
                  sampleDelivery?.merchant?.username ||
                  sampleOrder?.merchant?.username ||
                  'Харилцагчгүй';
          const totalPrice = delivered.reduce(
            (sum, item) => sum + Number(item.price || 0),
            0
          );
          const fee =
            effectiveType === 'driver'
              ? DRIVER_FEE
              : sampleDelivery?.merchant?.report_price || MERCHANT_FEE;
          const salary =
            delivered.length * fee + groupedOrders.length * ORDER_FEE;

          return {
            key: `${effectiveType}-${key}`,
            dateRange: `${startDate} ~ ${endDate}`,
            name,
            merchantId:
              effectiveType === 'driver' ? undefined : Number(merchantId) || undefined,
            email: merchant?.email || '',
            totalDeliveries: delivered.length + status5.length,
            deliveredDeliveries: delivered.length,
            status5Deliveries: status5.length,
            orderCount: groupedOrders.length,
            totalPrice,
            salary,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'mn'));

      const merchantDeliveryMap: Record<number, Delivery[]> = {};
      if (effectiveType !== 'driver') {
        keys.forEach((key) => {
          const combined = [
            ...(deliveredGroups[key] || []),
            ...(status5Groups[key] || []),
          ];
          const id = combined[0]?.merchant_id;
          if (id) merchantDeliveryMap[id] = combined;
        });
      }

      setReportData(rows);
      setDeliveriesByMerchantId(merchantDeliveryMap);
    } catch (error) {
      console.error('Report load error:', error);
      setReportData([]);
      setDeliveriesByMerchantId({});
      notify('error', getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userLoaded) void loadReportData();
    // Initial report intentionally runs once after the stored user is known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userLoaded]);

  const totals = useMemo(
    () =>
      reportData.reduce(
        (result, row) => ({
          totalDeliveries: result.totalDeliveries + row.totalDeliveries,
          deliveredDeliveries:
            result.deliveredDeliveries + row.deliveredDeliveries,
          status5Deliveries:
            result.status5Deliveries + row.status5Deliveries,
          orderCount: result.orderCount + row.orderCount,
          totalPrice: result.totalPrice + row.totalPrice,
          salary: result.salary + row.salary,
          difference:
            result.difference + (row.totalPrice - row.salary),
        }),
        {
          totalDeliveries: 0,
          deliveredDeliveries: 0,
          status5Deliveries: 0,
          orderCount: 0,
          totalPrice: 0,
          salary: 0,
          difference: 0,
        }
      ),
    [reportData]
  );

  type ReportCol = {
    key: string;
    title: string;
    align?: 'left' | 'right';
    render: (row: ReportRow) => React.ReactNode;
  };

  const columns = useMemo<ReportCol[]>(() => {
    const result: ReportCol[] = [
      { key: 'dateRange', title: 'Огноо', render: (row) => row.dateRange },
    ];
    if (!isCustomer) {
      result.push({
        key: 'name',
        title: effectiveType === 'driver' ? 'Жолооч' : 'Харилцагч',
        render: (row) => <span className="font-semibold">{row.name}</span>,
      });
    }
    if (isMerchantReport) {
      result.push({
        key: 'email',
        title: 'Имэйл',
        render: (row) =>
          row.email ? row.email : <span className="text-muted-foreground">Имэйлгүй</span>,
      });
    }
    if (effectiveType !== 'driver') {
      result.push({
        key: 'totalDeliveries',
        title: 'Нийт хүргэлт',
        align: 'right',
        render: (row) => row.totalDeliveries,
      });
    }
    result.push(
      {
        key: 'deliveredDeliveries',
        title: 'Хүргэсэн',
        align: 'right',
        render: (row) => row.deliveredDeliveries,
      },
      {
        key: 'status5Deliveries',
        title: 'Буцаасан',
        align: 'right',
        render: (row) => row.status5Deliveries,
      },
      {
        key: effectiveType === 'driver' ? 'totalDeliveries' : 'orderCount',
        title: effectiveType === 'driver' ? 'Нийт хүргэлт' : 'Захиалга',
        align: 'right',
        render: (row) =>
          effectiveType === 'driver' ? row.totalDeliveries : row.orderCount,
      },
      {
        key: 'totalPrice',
        title: 'Нийт тооцоо',
        align: 'right',
        render: (row) => money(row.totalPrice),
      },
      {
        key: 'salary',
        title: 'Тооцоо',
        align: 'right',
        render: (row) => money(row.salary),
      },
      {
        key: 'difference',
        title: 'Зөрүү',
        align: 'right',
        render: (row) => {
          const difference = row.totalPrice - row.salary;
          return (
            <span
              className={cn(
                'font-semibold tabular-nums',
                difference < 0 ? 'text-destructive' : 'text-green-600 dark:text-green-400',
              )}
            >
              {money(difference)}
            </span>
          );
        },
      },
    );
    return result;
  }, [effectiveType, isCustomer, isMerchantReport]);

  const exportToExcel = () => {
    if (reportData.length === 0) {
      notify('warning', 'Экспортлох өгөгдөл байхгүй байна');
      return;
    }

    const rows = reportData.map((row) => ({
      Огноо: row.dateRange,
      ...(!isCustomer && {
        [effectiveType === 'driver' ? 'Жолооч' : 'Харилцагч']: row.name,
      }),
      ...(effectiveType !== 'driver' && {
        'Нийт хүргэлт': row.totalDeliveries,
      }),
      Хүргэсэн: row.deliveredDeliveries,
      Буцаасан: row.status5Deliveries,
      [effectiveType === 'driver' ? 'Нийт хүргэлт' : 'Захиалга']:
        effectiveType === 'driver' ? row.totalDeliveries : row.orderCount,
      'Нийт тооцоо': row.totalPrice,
      Тооцоо: row.salary,
      Зөрүү: row.totalPrice - row.salary,
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Тайлан');
    XLSX.writeFile(
      workbook,
      `Report_${dateRange[0].format('YYYY-MM-DD')}_${dateRange[1].format(
        'YYYY-MM-DD'
      )}_${effectiveType}.xlsx`
    );
    notify('success', 'Excel файл татагдлаа');
  };

  const sendEmails = async () => {
    const selectedRows = reportData.filter(
      (row) =>
        row.merchantId && selectedMerchantIds.includes(row.merchantId)
    );
    if (selectedRows.length === 0) {
      notify('warning', 'Имэйл илгээх харилцагч сонгоно уу');
      return;
    }
    const missingEmails = selectedRows.filter((row) => !row.email?.trim());
    if (missingEmails.length > 0) {
      notify(
        'error',
        `Имэйл хаяггүй: ${missingEmails.map((row) => row.name).join(', ')}`
      );
      return;
    }
    if (
      !window.confirm(
        `${selectedRows.length} харилцагчид тайлан илгээх үү?`
      )
    ) {
      return;
    }

    setSendingEmail(true);
    try {
      const reports = selectedRows.map((row) => ({
        ...row,
        deliveries: (deliveriesByMerchantId[row.merchantId!] || []).map(
          (delivery) => ({
            id: delivery.id,
            date:
              delivery.delivered_at ||
              delivery.updatedAt ||
              delivery.createdAt,
            address: delivery.address,
            phone: delivery.phone,
            status:
              delivery.status_name?.status || String(delivery.status),
            price: Number(delivery.price || 0),
            driver: delivery.driver?.username,
          })
        ),
      }));
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/report/send-merchant-emails`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
          },
          body: JSON.stringify({ reports }),
        }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Имэйл илгээхэд алдаа гарлаа');
      }
      const failed = Array.isArray(result.results)
        ? result.results.filter(
            (item: { success?: boolean }) => !item.success
          )
        : [];
      if (failed.length > 0) {
        notify('warning', result.message || 'Зарим имэйл илгээгдсэнгүй');
      } else {
        notify('success', result.message || 'Имэйл амжилттай илгээгдлээ');
        setSelectedMerchantIds([]);
      }
    } catch (error) {
      notify('error', getErrorMessage(error));
    } finally {
      setSendingEmail(false);
    }
  };

  const typeOptions = [
    { value: 'driver', label: 'Жолооч' },
    { value: 'now', label: 'Одоо тооцоо' },
    { value: 'later', label: 'Дараа тооцоо' },
    { value: 'merchant', label: 'Харилцагч' },
  ];

  const summaryValue = (key: React.Key | undefined) => {
    switch (key) {
      case 'dateRange':
        return 'Нийт';
      case 'totalDeliveries':
        return totals.totalDeliveries;
      case 'deliveredDeliveries':
        return totals.deliveredDeliveries;
      case 'status5Deliveries':
        return totals.status5Deliveries;
      case 'orderCount':
        return totals.orderCount;
      case 'totalPrice':
        return money(totals.totalPrice);
      case 'salary':
        return money(totals.salary);
      case 'difference':
        return money(totals.difference);
      default:
        return '';
    }
  };

  const toggleMerchantRow = (merchantId: number | undefined, checked: boolean) => {
    if (!merchantId) return;
    setSelectedMerchantIds((prev) =>
      checked ? [...prev, merchantId] : prev.filter((id) => id !== merchantId),
    );
  };

  const dateStartYmd = dateRange[0].format('YYYY-MM-DD');
  const dateEndYmd = dateRange[1].format('YYYY-MM-DD');

  return (
    <div className="space-y-4 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Ерөнхий тайлан</h1>
          <p className="text-sm text-muted-foreground">
            Хүргэлт, буцаалт болон захиалгын нэгдсэн тооцоо
          </p>
        </div>
        <Badge
          variant="secondary"
          className={cn(
            'font-normal',
            effectiveType === 'driver'
              ? 'border-blue-600/30 bg-blue-600/10 text-blue-700 dark:text-blue-300'
              : 'border-purple-600/30 bg-purple-600/10 text-purple-700 dark:text-purple-300',
          )}
        >
          {typeOptions.find((item) => item.value === effectiveType)?.label}
        </Badge>
      </div>

      <div className={cn(cardClass, 'p-4')}>
        <div className="flex flex-wrap items-center gap-2">
          <MDatepicker value={dateStartYmd} onChange={(v) => setDateRange([dayjs(v), dateRange[1]])} />
          <MDatepicker value={dateEndYmd} onChange={(v) => setDateRange([dateRange[0], dayjs(v)])} />
          {!isCustomer && (
            <MSelect
              className="w-[150px]"
              value={reportType}
              onValueChange={(v) => v && setReportType(v as ReportType)}
              options={typeOptions.map((o) => ({ value: o.value, label: o.label }))}
            />
          )}
          {!isCustomer && (
            <MSelect
              className="w-[210px]"
              allowClear
              value={selectedId != null ? String(selectedId) : null}
              onValueChange={(v) => setSelectedId(v ? Number(v) : null)}
              placeholder={effectiveType === 'driver' ? 'Бүх жолооч' : 'Бүх харилцагч'}
              options={(effectiveType === 'driver' ? drivers : merchants).map((item) => ({
                value: String(item.id),
                label: item.username,
              }))}
            />
          )}
          <Button type="button" size="sm" disabled={loading} onClick={loadReportData}>
            {loading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Search className="mr-1 h-4 w-4" />}
            Хайх
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading || reportData.length === 0}
            onClick={exportToExcel}
          >
            <Download className="mr-1 h-4 w-4" />
            Excel татах
          </Button>
          {isMerchantReport && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={selectedMerchantIds.length === 0 || loading || sendingEmail}
              onClick={sendEmails}
            >
              {sendingEmail ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Mail className="mr-1 h-4 w-4" />
              )}
              Имэйл илгээх
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { title: 'Нийт хүргэлт', value: totals.totalDeliveries },
          { title: 'Хүргэсэн', value: totals.deliveredDeliveries },
          { title: 'Буцаасан', value: totals.status5Deliveries },
          { title: 'Нийт тооцоо', value: `${money(totals.totalPrice)}` },
          {
            title: 'Зөрүү',
            value: money(totals.difference),
            className:
              totals.difference < 0 ? 'text-destructive' : 'text-green-600 dark:text-green-400',
          },
        ].map((stat) => (
          <div key={stat.title} className={cn(cardClass, 'p-4')}>
            <p className="text-xs font-medium text-muted-foreground">{stat.title}</p>
            <p className={cn('mt-2 text-2xl font-semibold tabular-nums', stat.className)}>{stat.value}</p>
          </div>
        ))}
      </div>

      {isMerchantReport && selectedMerchantIds.length > 0 && (
        <p className="text-sm text-muted-foreground">{selectedMerchantIds.length} харилцагч сонгогдсон</p>
      )}

      <div className={cn('overflow-x-auto', tableCardClass, loading && 'opacity-60')}>
        <MTable>
          <MTableHeader>
            <MTableRow>
              {isMerchantReport ? <MTableHead className="w-10" /> : null}
              {columns.map((col) => (
                <MTableHead key={col.key} className={col.align === 'right' ? 'text-right' : undefined}>
                  {col.title}
                </MTableHead>
              ))}
            </MTableRow>
          </MTableHeader>
          <MTableBody>
            {reportData.length === 0 ? (
              <MTableRow>
                <MTableCell
                  colSpan={columns.length + (isMerchantReport ? 1 : 0)}
                  className="h-24 text-center text-muted-foreground"
                >
                  Сонгосон нөхцөлд тайлан олдсонгүй
                </MTableCell>
              </MTableRow>
            ) : (
              <>
                {reportData.map((row) => (
                  <MTableRow key={String(row.merchantId ?? row.key)}>
                    {isMerchantReport ? (
                      <MTableCell>
                        <MCheckbox
                          disabled={!row.merchantId}
                          checked={row.merchantId ? selectedMerchantIds.includes(row.merchantId) : false}
                          onCheckedChange={(c) => toggleMerchantRow(row.merchantId, c)}
                        />
                      </MTableCell>
                    ) : null}
                    {columns.map((col) => (
                      <MTableCell
                        key={col.key}
                        className={col.align === 'right' ? 'text-right tabular-nums' : undefined}
                      >
                        {col.render(row)}
                      </MTableCell>
                    ))}
                  </MTableRow>
                ))}
                <MTableRow className="bg-muted/40 font-semibold">
                  {isMerchantReport ? <MTableCell /> : null}
                  {columns.map((col) => (
                    <MTableCell
                      key={col.key}
                      className={col.align === 'right' ? 'text-right tabular-nums' : undefined}
                    >
                      {summaryValue(col.key)}
                    </MTableCell>
                  ))}
                </MTableRow>
              </>
            )}
          </MTableBody>
        </MTable>
      </div>
    </div>
  );
}
