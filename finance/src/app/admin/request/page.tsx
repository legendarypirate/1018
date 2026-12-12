'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  AdminPage,
  AdminActionButton,
  AdminDrawer,
} from '@/components/admin';
import {
  MInput,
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

const API = process.env.NEXT_PUBLIC_API_URL || '';

interface Request {
  id: number;
  stock: number;
  name: string;
  merchant_id: number;
  ware_id: number;
  status: number;
  type: number;
  createdAt: string;
  updatedAt: string;
  good: { id: number; name: string };
  merchant: { id: number; username: string };
  ware: { id: number; name: string };
}

interface Good {
  id: number;
  stock: number;
  name: string;
  merchant_id: number;
  ware_id: number;
}

type DrawerType = 'create' | 'in' | 'out';

const TYPE_BADGE: Record<number, string> = {
  1: 'border-green-600/30 bg-green-600/10 text-green-700 dark:text-green-400',
  2: 'border-blue-600/30 bg-blue-600/10 text-blue-700 dark:text-blue-400',
  3: 'border-orange-600/30 bg-orange-600/10 text-orange-700 dark:text-orange-400',
};

const STATUS_BADGE: Record<number, string> = {
  1: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  2: 'border-green-600/30 bg-green-600/10 text-green-700 dark:text-green-400',
  3: 'border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-400',
};

function typeLabel(value: number) {
  switch (value) {
    case 1:
      return 'Бараа үүсгэх';
    case 2:
      return 'Орлогдох';
    case 3:
      return 'Зарлагадах';
    default:
      return `Төрөл (${value})`;
  }
}

function statusLabel(value: number) {
  switch (value) {
    case 1:
      return 'Шинэ';
    case 2:
      return 'Зөвшөөрсөн';
    case 3:
      return 'Цуцалсан';
    default:
      return `Төлөв (${value})`;
  }
}

const emptyForm = (merchantId: number | null) => ({
  type: '1',
  name: '',
  amount: '',
  good_id: '',
  merchant_id: merchantId != null ? String(merchantId) : '',
  ware_id: '',
});

export default function RequestPage() {
  const [request, setRequest] = useState<Request[]>([]);
  const [loading, setLoading] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [merchants, setMerchants] = useState<{ id: number; username: string }[]>([]);
  const [wares, setWares] = useState<{ id: number; name: string }[]>([]);
  const [user, setUser] = useState<{ role?: number; id?: number } | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [drawerType, setDrawerType] = useState<DrawerType>('create');
  const [goods, setGood] = useState<Good[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(emptyForm(null));

  const isMerchant = user?.role === 2;
  const merchantId = isMerchant ? user?.id ?? null : null;

  useEffect(() => {
    document.title = 'Агуулахын барааны хүсэлт';

    const fetchInitialData = async () => {
      setLoading(true);
      try {
        const userData = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
        const parsedUser = userData ? JSON.parse(userData) : null;
        setUser(parsedUser);
        setUsername(typeof window !== 'undefined' ? localStorage.getItem('username') : null);
        setForm(emptyForm(parsedUser?.role === 2 ? parsedUser.id : null));

        let goodsUrl = `${API}/api/request`;
        if (parsedUser?.role === 2) {
          goodsUrl += `?merchant_id=${parsedUser.id}`;
        }

        const goodsRes = await fetch(goodsUrl);
        const goodsResult = await goodsRes.json();
        if (goodsResult.success) {
          setRequest(goodsResult.data);
        }

        const userRes = await fetch(`${API}/api/user`);
        const userResult = await userRes.json();
        if (userResult.success) {
          setMerchants(userResult.data.filter((u: { role_id: number }) => u.role_id === 2));
        }

        const wareRes = await fetch(`${API}/api/ware`);
        const wareResult = await wareRes.json();
        if (wareResult.success) {
          setWares(wareResult.data);
        }
      } catch (err) {
        console.error('Fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    void fetchInitialData();
  }, []);

  const fetchGoods = async () => {
    try {
      let url = `${API}/api/good`;
      if (user?.role === 2 && user.id) {
        url += `?merchant_id=${user.id}`;
      }
      const res = await fetch(url);
      const result = await res.json();
      if (result.success) {
        setGood(result.data);
      }
    } catch (err) {
      console.error('Failed to fetch goods:', err);
    }
  };

  const handleCreateGood = async () => {
    setDrawerVisible(true);
    setDrawerType('create');
    setForm((f) => ({ ...f, type: '1' }));
    await fetchGoods();
  };

  const handleDrawerClose = () => {
    setDrawerVisible(false);
    setForm(emptyForm(merchantId));
  };

  const onTypeChange = (type: string) => {
    setForm((f) => ({ ...f, type }));
    if (type === '1') setDrawerType('create');
    else if (type === '2') {
      setDrawerType('in');
      void fetchGoods();
    } else if (type === '3') {
      setDrawerType('out');
      void fetchGoods();
    }
  };

  const handleFormSubmit = async () => {
    const typeNum = Number(form.type);
    const payload: Record<string, unknown> = {
      type: typeNum,
      merchant_id: isMerchant ? Number(merchantId) : Number(form.merchant_id),
      ware_id: Number(form.ware_id),
      amount: Number(form.amount),
    };
    if (drawerType === 'create') {
      payload.name = form.name.trim();
    } else {
      payload.good_id = Number(form.good_id);
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API}/api/request/stock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (response.ok) {
        setRequest((prev) => [...prev, result.data]);
        handleDrawerClose();
        toast.success('Амжилттай хадгаллаа');
      } else {
        toast.error(result.message || 'Амжилтгүй');
      }
    } catch (error) {
      console.error('Validation or request failed:', error);
      toast.error('Алдаа гарлаа');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (id: number) => {
    try {
      const response = await fetch(`${API}/api/request/approve/${id}`, { method: 'PUT' });
      const result = await response.json();
      if (result.success) {
        toast.success('Амжилттай зөвшөөрлөө');
        setRequest((prev) => prev.map((req) => (req.id === id ? { ...req, status: 2 } : req)));
      } else {
        toast.error(result.message || 'Амжилтгүй');
      }
    } catch (error) {
      console.error(error);
      toast.error('Алдаа гарлаа');
    }
  };

  const handleDecline = async (id: number) => {
    try {
      const response = await fetch(`${API}/api/request/decline/${id}`, { method: 'PUT' });
      const result = await response.json();
      if (result.success) {
        toast.message('Амжилттай цуцаллаа');
      } else {
        toast.error(result.message || 'Амжилтгүй');
      }
    } catch (error) {
      console.error(error);
      toast.error('Алдаа гарлаа');
    }
  };

  const goodName = (record: Request) => {
    if (record.type === 1) return record.name;
    if ((record.type === 2 || record.type === 3) && record.good) return record.good.name;
    return '-';
  };

  return (
    <AdminPage
      title="Агуулахын бараа"
      extra={<AdminActionButton onClick={() => void handleCreateGood()}>Хүсэлт үүсгэх</AdminActionButton>}
    >
      <div className={cn('overflow-auto', tableCardClass)}>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-neon" />
          </div>
        ) : (
          <MTable>
            <MTableHeader>
              <MTableRow>
                <MTableHead>Агуулах</MTableHead>
                <MTableHead>Дэлгүүр</MTableHead>
                <MTableHead>Барааны нэр</MTableHead>
                <MTableHead>Тоо</MTableHead>
                <MTableHead>Төрөл</MTableHead>
                <MTableHead>Төлөв</MTableHead>
                {user?.role === 1 ? <MTableHead>Үйлдэл</MTableHead> : null}
              </MTableRow>
            </MTableHeader>
            <MTableBody>
              {request.length === 0 ? (
                <MTableRow>
                  <MTableCell
                    colSpan={user?.role === 1 ? 7 : 6}
                    className="h-24 text-center text-muted-foreground"
                  >
                    Мэдээлэл байхгүй
                  </MTableCell>
                </MTableRow>
              ) : (
                request.map((record) => (
                  <MTableRow key={record.id}>
                    <MTableCell>{record.ware?.name}</MTableCell>
                    <MTableCell>{record.merchant?.username}</MTableCell>
                    <MTableCell>{goodName(record)}</MTableCell>
                    <MTableCell>{record.stock}</MTableCell>
                    <MTableCell>
                      <Badge variant="outline" className={cn('font-normal', TYPE_BADGE[record.type])}>
                        {typeLabel(record.type)}
                      </Badge>
                    </MTableCell>
                    <MTableCell>
                      <Badge variant="outline" className={cn('font-normal', STATUS_BADGE[record.status])}>
                        {statusLabel(record.status)}
                      </Badge>
                    </MTableCell>
                    {user?.role === 1 ? (
                      <MTableCell>
                        {record.status === 1 ? (
                          <div className="flex gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="text-green-600"
                              onClick={() => void handleApprove(record.id)}
                            >
                              <CheckCircle className="mr-1 h-4 w-4" />
                              Зөвшөөрөх
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="text-destructive"
                              onClick={() => void handleDecline(record.id)}
                            >
                              <XCircle className="mr-1 h-4 w-4" />
                              Цуцлах
                            </Button>
                          </div>
                        ) : null}
                      </MTableCell>
                    ) : null}
                  </MTableRow>
                ))
              )}
            </MTableBody>
          </MTable>
        )}
      </div>

      <AdminDrawer
        open={drawerVisible}
        onClose={handleDrawerClose}
        title={
          drawerType === 'create'
            ? 'Бараа үүсгэх'
            : drawerType === 'in'
              ? 'Орлого нэмэх'
              : 'Зарлага хасах'
        }
        onSubmit={handleFormSubmit}
        submitLoading={submitting}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Үйлдэл</Label>
            <div className="flex flex-col gap-2">
              {[
                { value: '1', label: 'Бараа үүсгэх' },
                { value: '2', label: 'Орлого' },
                { value: '3', label: 'Зарлага' },
              ].map((opt) => (
                <label key={opt.value} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="request-type"
                    checked={form.type === opt.value}
                    onChange={() => onTypeChange(opt.value)}
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>

          {drawerType === 'create' && (
            <>
              <div className="space-y-2">
                <Label>Барааны нэр</Label>
                <MInput
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Үлдэгдэл</Label>
                <MInput
                  type="number"
                  min={0}
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                />
              </div>
            </>
          )}

          {(drawerType === 'in' || drawerType === 'out') && (
            <>
              <div className="space-y-2">
                <Label>Бараа</Label>
                <MSelect
                  value={form.good_id || null}
                  onValueChange={(v) => setForm((f) => ({ ...f, good_id: v ?? '' }))}
                  placeholder="Бараа сонгох"
                  options={goods.map((g) => ({ value: String(g.id), label: g.name }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Тоо хэмжээ</Label>
                <MInput
                  type="number"
                  min={1}
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                />
              </div>
            </>
          )}

          {isMerchant ? (
            <>
              <div className="space-y-2">
                <Label>Дэлгүүр</Label>
                <div className="rounded-md border border-border bg-muted px-3 py-2 text-sm">{username}</div>
              </div>
              <input type="hidden" value={merchantId ?? ''} readOnly />
            </>
          ) : (
            <div className="space-y-2">
              <Label>Дэлгүүр</Label>
              <MSelect
                value={form.merchant_id || null}
                onValueChange={(v) => setForm((f) => ({ ...f, merchant_id: v ?? '' }))}
                placeholder="Дэлгүүр сонгох"
                options={merchants.map((m) => ({ value: String(m.id), label: m.username }))}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label>Агуулах</Label>
            <MSelect
              value={form.ware_id || null}
              onValueChange={(v) => setForm((f) => ({ ...f, ware_id: v ?? '' }))}
              placeholder="Агуулах сонгох"
              options={wares.map((w) => ({ value: String(w.id), label: w.name }))}
            />
          </div>
        </div>
      </AdminDrawer>
    </AdminPage>
  );
}