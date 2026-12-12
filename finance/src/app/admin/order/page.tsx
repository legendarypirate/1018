'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { toast } from 'sonner';
import dayjs, { Dayjs } from 'dayjs';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AdminDrawer } from '@/components/admin';
import {
  MCheckbox,
  MInput,
  MSelect,
  MDatepicker,
  MFilters,
  type FilterField,
  MTable,
  MTableBody,
  MTableCell,
  MTableHead,
  MTableHeader,
  MTableRow,
  TableFooter,
  tableCardClass,
} from '@/components/custom';
import { Loader2 } from 'lucide-react';

dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);

const API = process.env.NEXT_PUBLIC_API_URL || '';

interface Order {
  id: number;
  phone: string;
  address: string;
  status: number | string;
  comment: string;
  driver: { username: string };
  createdAt: string;
  merchant: { username: string };
  status_name: { status: string; color: string };
}

interface Status {
  id: number;
  label: string;
  color: string;
}

const STATUS_COLORS: Record<string, string> = {
  orange: '#fa8c16',
  blue: '#1890ff',
  green: '#52c41a',
  red: '#ff4d4f',
  gray: '#8c8c8c',
};

export default function OrderPage() {
  const [selectedRowKeys, setSelectedRowKeys] = useState<number[]>([]);
  const [merchantFilter, setMerchantFilter] = useState('');
  const [dateStart, setDateStart] = useState<string>('');
  const [dateEnd, setDateEnd] = useState<string>('');
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [merchants, setMerchants] = useState<{ id: number; username: string }[]>([]);
  const [orderData, setOrderData] = useState<Order[]>([]);
  const [drivers, setDrivers] = useState<{ id: number; username: string }[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [permissions, setPermissions] = useState<string[]>([]);
  const [phoneFilter, setPhoneFilter] = useState('');
  const [selectedStatuses, setSelectedStatuses] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [drawerForm, setDrawerForm] = useState({
    merchantId: '',
    phone: '',
    address: '',
    comment: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const userData = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
  const user = userData ? JSON.parse(userData) : null;
  const isMerchant = user?.role === 2;
  const username = typeof window !== 'undefined' ? localStorage.getItem('username') : null;
  const merchantId = isMerchant ? user?.id : null;

  const [statusList] = useState<Status[]>([
    { id: 1, label: 'Шинэ', color: 'orange' },
    { id: 2, label: 'Жолоочид', color: 'blue' },
    { id: 3, label: 'Хүргэсэн', color: 'green' },
    { id: 4, label: 'Цуцалсан', color: 'red' },
  ]);

  const dateRange: [Dayjs | null, Dayjs | null] = useMemo(
    () => [
      dateStart ? dayjs(dateStart) : null,
      dateEnd ? dayjs(dateEnd) : null,
    ],
    [dateStart, dateEnd],
  );

  const toggleStatus = (id: number) => {
    setSelectedStatuses((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );
    setPagination((p) => ({ ...p, current: 1 }));
  };

  useEffect(() => {
    document.title = 'Татан авалт';
    if (isMerchant && merchantId) {
      setDrawerForm((f) => ({ ...f, merchantId: String(merchantId) }));
    }
    const saved = localStorage.getItem('permissions');
    if (saved) setPermissions(JSON.parse(saved));
  }, [isMerchant, merchantId]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const userData = localStorage.getItem('user');
        const u = userData ? JSON.parse(userData) : null;

        if (merchants.length === 0) {
          const merchantRes = await fetch(`${API}/api/user/merchant`);
          const merchantsResult = await merchantRes.json();
          if (merchantsResult.success) {
            setMerchants(merchantsResult.data);
          }
        }

        const { current, pageSize } = pagination;
        let url = `${API}/api/order?page=${current}&limit=${pageSize}`;

        if (u && u.role === 2) {
          url += `&merchant_id=${u.id}`;
        }
        if (phoneFilter) {
          url += `&phone=${phoneFilter}`;
        }
        if (selectedStatuses.length > 0) {
          url += `&status_ids=${selectedStatuses.join(',')}`;
        }
        if (dateRange[0] && dateRange[1]) {
          url += `&start_date=${dateRange[0].format('YYYY-MM-DD')}`;
          url += `&end_date=${dateRange[1].format('YYYY-MM-DD')}`;
        }

        const orderRes = await fetch(url);
        const ordersResult = await orderRes.json();

        if (ordersResult.success) {
          setOrderData(ordersResult.data);
          setPagination((prev) => ({
            ...prev,
            total: ordersResult.pagination.total,
          }));
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [
    pagination.current,
    pagination.pageSize,
    phoneFilter,
    selectedStatuses,
    dateStart,
    dateEnd,
    merchants.length,
  ]);

  const hasPermission = (perm: string) => permissions.includes(perm);

  const filteredData = useMemo(() => {
    return orderData.filter((item) => {
      const matchesMerchant = item.merchant?.username
        ?.toLowerCase()
        .includes(merchantFilter.toLowerCase());

      const itemDate = dayjs(item.createdAt);
      const matchesDate =
        !dateRange[0] ||
        !dateRange[1] ||
        (itemDate.isSameOrAfter(dateRange[0]?.startOf('day')) &&
          itemDate.isSameOrBefore(dateRange[1]?.endOf('day')));

      return matchesMerchant && matchesDate;
    });
  }, [orderData, merchantFilter, dateRange]);

  const pageIds = filteredData.map((o) => o.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedRowKeys.includes(id));
  const somePageSelected = pageIds.some((id) => selectedRowKeys.includes(id));

  const toggleAllPage = (checked: boolean) => {
    if (checked) {
      setSelectedRowKeys((prev) => [...new Set([...prev, ...pageIds])]);
    } else {
      setSelectedRowKeys((prev) => prev.filter((id) => !pageIds.includes(id)));
    }
  };

  const toggleRow = (id: number, checked: boolean) => {
    setSelectedRowKeys((prev) =>
      checked ? [...prev, id] : prev.filter((k) => k !== id),
    );
  };

  const handleOk = async () => {
    const mid = isMerchant ? merchantId : Number(drawerForm.merchantId);
    if (!mid || !drawerForm.phone.trim() || !drawerForm.address.trim()) {
      toast.error('Бүх шаардлагатай талбарыг бөглөнө үү');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        merchant_id: mid,
        phone: drawerForm.phone,
        address: drawerForm.address,
        status: 1,
        comment: drawerForm.comment,
      };

      const response = await fetch(`${API}/api/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (result.success) {
        const refreshed = await fetch(`${API}/api/order`);
        const refreshedResult = await refreshed.json();
        if (refreshedResult.success) {
          setOrderData(refreshedResult.data);
        }
        setDrawerForm({
          merchantId: isMerchant ? String(merchantId) : '',
          phone: '',
          address: '',
          comment: '',
        });
        setIsDrawerVisible(false);
        toast.success('Захиалга үүслээ');
      } else {
        toast.error(result.message || 'Failed to create delivery');
      }
    } catch (err) {
      console.error('Validation or request error:', err);
      toast.error('Алдаа гарлаа');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAllocateToDriver = async () => {
    if (selectedRowKeys.length === 0) {
      toast.warning('Please select at least one delivery.');
      return;
    }

    try {
      const response = await fetch(`${API}/api/user/drivers`);
      const result = await response.json();

      if (result.success) {
        setDrivers(result.data);
        setIsModalVisible(true);
      } else {
        toast.error('Failed to load drivers.');
      }
    } catch (error) {
      console.error('Error fetching drivers:', error);
      toast.error('Error fetching drivers.');
    }
  };

  const handleSaveAllocation = async () => {
    if (!selectedDriverId) {
      toast.warning('Please select a driver!');
      return;
    }

    try {
      const response = await fetch(`${API}/api/order/allocate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          driver_id: Number(selectedDriverId),
          delivery_ids: selectedRowKeys,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setIsModalVisible(false);
        setSelectedDriverId(null);
        toast.success('Deliveries allocated to the driver successfully.');

        const updatedDeliveriesResponse = await fetch(`${API}/api/order`);
        const updatedDeliveries = await updatedDeliveriesResponse.json();

        if (updatedDeliveries.success) {
          setOrderData(updatedDeliveries.data);
        }
        setSelectedRowKeys([]);
      } else {
        toast.error('Failed to allocate deliveries.');
      }
    } catch (error) {
      console.error('Error allocating deliveries:', error);
    }
  };

  const filterFields: FilterField[] = [
    {
      key: 'phone',
      type: 'text',
      label: 'Утас',
      placeholder: 'Filter by Phone',
    },
  ];

  const filterValues = { phone: phoneFilter };

  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.pageSize));

  return (
    <div className="pb-24 text-foreground">
      <h1 className="mb-4 text-lg font-semibold">Татан авалт</h1>

      <MFilters
        dense
        fields={filterFields}
        values={filterValues}
        onChange={(key, value) => {
          if (key === 'phone') {
            setPhoneFilter(String(value ?? ''));
            setPagination((p) => ({ ...p, current: 1 }));
          }
        }}
        onSearch={() => setPagination((p) => ({ ...p, current: 1 }))}
        onClear={() => {
          setPhoneFilter('');
          setDateStart('');
          setDateEnd('');
          setSelectedStatuses([]);
          setPagination((p) => ({ ...p, current: 1 }));
        }}
        hasActiveFilters={
          !!phoneFilter || !!dateStart || !!dateEnd || selectedStatuses.length > 0
        }
      >
        <MDatepicker
          value={dateStart || undefined}
          onChange={setDateStart}
          placeholder="Эхлэх"
          className="w-[130px]"
        />
        <MDatepicker
          value={dateEnd || undefined}
          onChange={setDateEnd}
          placeholder="Дуусах"
          className="w-[130px]"
        />
        {statusList.map((status) => (
          <button
            key={status.id}
            type="button"
            onClick={() => toggleStatus(status.id)}
            className="shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-neon/40"
          >
            <Badge
              style={{ backgroundColor: STATUS_COLORS[status.color] || status.color }}
              className={cn(
                'inline-flex cursor-pointer select-none items-center rounded-full border px-2.5 py-0.5 text-xs text-white',
                selectedStatuses.includes(status.id)
                  ? 'border-neon ring-1 ring-neon/50'
                  : 'border-transparent',
              )}
            >
              {status.label}
            </Badge>
          </button>
        ))}
        {hasPermission('order:create_order') && (
          <Button
            type="button"
            size="sm"
            className="ml-auto bg-neon/85 text-white hover:bg-neon"
            onClick={() => setIsDrawerVisible(true)}
          >
            + Захиалга үүсгэх
          </Button>
        )}
      </MFilters>

      <div className={cn('mt-3 overflow-auto', tableCardClass, 'rounded-b-none border-b-0')}>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-neon" />
          </div>
        ) : (
          <MTable>
            <MTableHeader>
              <MTableRow>
                <MTableHead className="w-[40px] text-center">
                  <MCheckbox
                    checked={allPageSelected ? true : somePageSelected ? 'indeterminate' : false}
                    onCheckedChange={(v) => toggleAllPage(v)}
                  />
                </MTableHead>
                <MTableHead>Үүссэн огноо</MTableHead>
                <MTableHead>Мерчанд нэр</MTableHead>
                <MTableHead>Утас</MTableHead>
                <MTableHead>Хаяг</MTableHead>
                <MTableHead>Төлөв</MTableHead>
                <MTableHead>Тайлбар</MTableHead>
                <MTableHead>Жолооч нэр</MTableHead>
              </MTableRow>
            </MTableHeader>
            <MTableBody>
              {filteredData.length === 0 ? (
                <MTableRow>
                  <MTableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    Мэдээлэл байхгүй
                  </MTableCell>
                </MTableRow>
              ) : (
                filteredData.map((record) => {
                  const found = statusList.find((s) => s.id === Number(record.status));
                  return (
                    <MTableRow key={record.id}>
                      <MTableCell className="text-center">
                        <MCheckbox
                          checked={selectedRowKeys.includes(record.id)}
                          onCheckedChange={(c) => toggleRow(record.id, c)}
                        />
                      </MTableCell>
                      <MTableCell>
                        {dayjs(record.createdAt).format('YYYY-MM-DD hh:mm A')}
                      </MTableCell>
                      <MTableCell>{record.merchant?.username || '-'}</MTableCell>
                      <MTableCell>{record.phone}</MTableCell>
                      <MTableCell>{record.address}</MTableCell>
                      <MTableCell>
                        <Badge
                          className="border-0 font-normal text-white"
                          style={{
                            backgroundColor: found
                              ? STATUS_COLORS[found.color]
                              : '#8c8c8c',
                          }}
                        >
                          {found?.label || 'Unknown'}
                        </Badge>
                      </MTableCell>
                      <MTableCell>{record.comment}</MTableCell>
                      <MTableCell>{record.driver?.username || '-'}</MTableCell>
                    </MTableRow>
                  );
                })
              )}
            </MTableBody>
          </MTable>
        )}
        <TableFooter
          total={pagination.total}
          page={pagination.current}
          totalPages={totalPages}
          pageSize={pagination.pageSize}
          onPageChange={(page) => setPagination((p) => ({ ...p, current: page }))}
          onPageSizeChange={(size) =>
            setPagination((p) => ({ ...p, current: 1, pageSize: size }))
          }
        />
      </div>

      <AdminDrawer
        open={isDrawerVisible}
        onClose={() => setIsDrawerVisible(false)}
        title="Захиалга үүсгэх"
        onSubmit={handleOk}
        submitText="Үүсгэх"
        submitLoading={submitting}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Дэлгүүрийн нэр</Label>
            {isMerchant ? (
              <div className="min-h-8 rounded-md border border-border bg-muted px-3 py-1 text-foreground">
                {username}
              </div>
            ) : (
              <MSelect
                value={drawerForm.merchantId || null}
                onValueChange={(v) => setDrawerForm((f) => ({ ...f, merchantId: v ?? '' }))}
                placeholder="Select a merchant"
                options={merchants.map((m) => ({ value: String(m.id), label: m.username }))}
              />
            )}
          </div>
          <div className="space-y-2">
            <Label>Утас</Label>
            <MInput
              value={drawerForm.phone}
              onChange={(e) => setDrawerForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="Enter phone number"
            />
          </div>
          <div className="space-y-2">
            <Label>Хаяг</Label>
            <MInput
              value={drawerForm.address}
              onChange={(e) => setDrawerForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Enter address"
            />
          </div>
          <div className="space-y-2">
            <Label>Тайлбар</Label>
            <MInput
              value={drawerForm.comment}
              onChange={(e) => setDrawerForm((f) => ({ ...f, comment: e.target.value }))}
              placeholder="Enter comment"
            />
          </div>
        </div>
      </AdminDrawer>

      {hasPermission('order:allocate_order') && (
        <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 px-6 py-4 text-foreground shadow-lg backdrop-blur">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{selectedRowKeys.length}</span> сонгогдсон
            </div>
            <Button
              type="button"
              disabled={selectedRowKeys.length === 0}
              className="bg-neon/85 text-white hover:bg-neon"
              onClick={() => void handleAllocateToDriver()}
            >
              Allocate to Driver
            </Button>
          </div>
        </div>
      )}

      <Dialog open={isModalVisible} onOpenChange={setIsModalVisible}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Select Driver</DialogTitle>
          </DialogHeader>
          <MSelect
            value={selectedDriverId}
            onValueChange={setSelectedDriverId}
            placeholder="Select a driver"
            options={drivers.map((d) => ({ value: String(d.id), label: d.username }))}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsModalVisible(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleSaveAllocation()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}