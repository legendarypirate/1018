'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  AdminPage,
  AdminToolbar,
  AdminActionButton,
  AdminSearchInput,
  AdminInput,
  AdminTable,
  AdminTableActions,
  AdminDrawer,
  AdminStatusBadge,
  AdminPagination,
} from '@/components/admin';
import type { AdminTableColumn } from '@/components/admin/AdminTable';

interface Warehouse {
  id: number;
  name: string;
  createdAt?: string;
  goodsCount?: number;
  requestCount?: number;
  unused?: boolean;
}

export default function WarehousePage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [formName, setFormName] = useState('');
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });
  const [deleteTarget, setDeleteTarget] = useState<Warehouse | null>(null);

  const apiBase = process.env.NEXT_PUBLIC_API_URL;

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/ware`);
      const result = await res.json();
      if (result.success) {
        setWarehouses(result.data || []);
      } else {
        toast.error(result.message || 'Агуулах ачаалахад алдаа гарлаа');
      }
    } catch (error) {
      console.error('Error fetching warehouses:', error);
      toast.error('Агуулах ачаалахад алдаа гарлаа');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Агуулах';
    fetchData();
  }, []);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return warehouses;
    return warehouses.filter((w) => w.name.toLowerCase().includes(q));
  }, [warehouses, search]);

  const pageData = useMemo(() => {
    const start = (pagination.current - 1) * pagination.pageSize;
    return filteredData.slice(start, start + pagination.pageSize);
  }, [filteredData, pagination]);

  const openCreate = () => {
    setEditing(null);
    setFormName('');
    setDrawerOpen(true);
  };

  const openEdit = (record: Warehouse) => {
    setEditing(record);
    setFormName(record.name);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditing(null);
    setFormName('');
  };

  const handleSave = async () => {
    if (!formName.trim()) {
      toast.error('Агуулахын нэр оруулна уу');
      return;
    }
    setSaving(true);
    try {
      const url = editing
        ? `${apiBase}/api/ware/${editing.id}`
        : `${apiBase}/api/ware`;
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: formName.trim() }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || result.success === false) {
        toast.error(result.message || 'Хадгалахад алдаа гарлаа');
        return;
      }
      toast.success(editing ? 'Агуулах шинэчлэгдлээ' : 'Агуулах үүслээ');
      closeDrawer();
      await fetchData();
    } catch {
      toast.error('Хадгалахад алдаа гарлаа');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRequest = (record: Warehouse) => {
    const unused = record.unused !== false && !record.goodsCount && !record.requestCount;
    if (!unused) {
      toast.warning(
        'Энэ агуулах ашиглагдаж байна. Бараа эсвэл хүсэлттэй агуулахаа устгах боломжгүй.',
      );
      return;
    }
    setDeleteTarget(record);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`${apiBase}/api/ware/${deleteTarget.id}`, {
      method: 'DELETE',
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
      toast.error(json.message || 'Устгахад алдаа гарлаа');
      return;
    }
    toast.success('Агуулах устгагдлаа');
    setDeleteTarget(null);
    await fetchData();
  };

  const columns: AdminTableColumn<Warehouse>[] = [
    {
      key: 'createdAt',
      title: 'Үүссэн огноо',
      render: (row) =>
        row.createdAt ? dayjs(row.createdAt).format('YYYY-MM-DD HH:mm') : '—',
    },
    {
      key: 'name',
      title: 'Нэр',
      render: (row) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <span>{row.name}</span>
          <AdminStatusBadge
            state={row.unused ? 'inactive' : 'active'}
            label={
              row.unused
                ? 'Ашиглагдаагүй'
                : `${(row.goodsCount || 0) + (row.requestCount || 0)} бараа/хүсэлт`
            }
          />
        </span>
      ),
    },
    {
      key: 'actions',
      title: 'Үйлдэл',
      className: 'w-[100px]',
      render: (row) => (
        <AdminTableActions
          onEdit={() => openEdit(row)}
          onDelete={() => handleDeleteRequest(row)}
          deleteDisabled={
            row.unused === false || !!(row.goodsCount || row.requestCount)
          }
        />
      ),
    },
  ];

  return (
    <AdminPage title="Агуулах">
      <AdminToolbar
        filters={
          <AdminSearchInput
            placeholder="Нэрээр хайх..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPagination((p) => ({ ...p, current: 1 }));
            }}
          />
        }
        actions={
          <AdminActionButton onClick={openCreate}>+ Агуулах үүсгэх</AdminActionButton>
        }
      />

      <AdminTable columns={columns} data={pageData} rowKey="id" loading={loading} compact />

      <AdminPagination
        current={pagination.current}
        pageSize={pagination.pageSize}
        total={filteredData.length}
        onChange={(page, pageSize) => setPagination({ current: page, pageSize })}
      />

      <AdminDrawer
        title={editing ? 'Агуулах засах' : 'Агуулах үүсгэх'}
        open={drawerOpen}
        onClose={closeDrawer}
        onSubmit={handleSave}
        submitText={editing ? 'Хадгалах' : 'Үүсгэх'}
        submitLoading={saving}
        widthClass="sm:max-w-md"
      >
        <div className="space-y-2">
          <Label htmlFor="ware-name">Агуулахын нэр</Label>
          <AdminInput
            id="ware-name"
            placeholder="Нэр оруулах"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
          />
        </div>
      </AdminDrawer>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Агуулах устгах уу?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            &quot;{deleteTarget?.name}&quot; устгагдана. Энэ үйлдлийг буцаах боломжгүй.
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Болих
            </Button>
            <Button type="button" variant="destructive" onClick={() => void confirmDelete()}>
              Устгах
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}