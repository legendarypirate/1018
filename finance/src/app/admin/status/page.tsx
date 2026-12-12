'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  AdminPage,
  AdminToolbar,
  AdminActionButton,
  AdminSearchInput,
  AdminInput,
  AdminTable,
  AdminTableActions,
  AdminDrawer,
  AdminPagination,
} from '@/components/admin';
import type { AdminTableColumn } from '@/components/admin/AdminTable';

interface DeliveryStatus {
  id: number;
  status: string;
  color?: string;
  createdAt: string;
}

const API = process.env.NEXT_PUBLIC_API_URL || '';
const DEFAULT_STATUS_COLOR = '#14b8a6';

function normalizeHexColor(value: string | undefined): string {
  if (!value) return DEFAULT_STATUS_COLOR;
  const trimmed = value.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9A-Fa-f]{3}$/.test(trimmed)) {
    const h = trimmed.slice(1);
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
  }
  return DEFAULT_STATUS_COLOR;
}

export default function StatusPage() {
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [statusData, setStatusData] = useState<DeliveryStatus[]>([]);
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formStatus, setFormStatus] = useState('');
  const [formColor, setFormColor] = useState(DEFAULT_STATUS_COLOR);

  const loadStatuses = async () => {
    try {
      const res = await fetch(`${API}/api/status`);
      const result = await res.json();
      if (result.success) {
        setStatusData(result.data);
      }
    } catch (error) {
      console.error('Error fetching statuses:', error);
      toast.error('Төлөв ачааллахад алдаа гарлаа');
    }
  };

  useEffect(() => {
    document.title = 'Хүргэлтийн төлөв';
    loadStatuses();
  }, []);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return statusData;
    return statusData.filter((row) => row.status.toLowerCase().includes(q));
  }, [statusData, search]);

  const pageData = useMemo(() => {
    const start = (pagination.current - 1) * pagination.pageSize;
    return filteredData.slice(start, start + pagination.pageSize);
  }, [filteredData, pagination]);

  const columns: AdminTableColumn<DeliveryStatus>[] = [
    {
      key: 'createdAt',
      title: 'Үүссэн огноо',
      render: (row) => dayjs(row.createdAt).format('YYYY-MM-DD hh:mm A'),
    },
    {
      key: 'status',
      title: 'Төлөв',
      render: (row) => (
        <Badge style={{ backgroundColor: row.color || undefined }} className="text-white border-0">
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'color',
      title: 'Өнгө',
      render: (row) => {
        const hex = normalizeHexColor(row.color);
        return (
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-5 w-5 shrink-0 rounded border border-border"
              style={{ backgroundColor: row.color || hex }}
              title={row.color || hex}
            />
            <span className="font-mono text-xs text-muted-foreground">{row.color || hex}</span>
          </div>
        );
      },
    },
    {
      key: 'actions',
      title: 'Үйлдэл',
      className: 'w-[100px]',
      render: (row) => (
        <AdminTableActions
          onEdit={() => openEditDrawer(row)}
          onDelete={() => handleDelete(row.id)}
        />
      ),
    },
  ];

  const handleDelete = async (id: number) => {
    if (!window.confirm('Энэ төлөвийг устгах уу?')) return;
    try {
      const response = await fetch(`${API}/api/status/${id}`, { method: 'DELETE' });
      if (response.ok) {
        toast.success('Устгагдлаа');
        await loadStatuses();
      } else {
        toast.error('Устгахад алдаа гарлаа');
      }
    } catch (error) {
      console.error('Error deleting:', error);
      toast.error('Устгахад алдаа гарлаа');
    }
  };

  const openCreateDrawer = () => {
    setEditingId(null);
    setFormStatus('');
    setFormColor(DEFAULT_STATUS_COLOR);
    setIsDrawerVisible(true);
  };

  const openEditDrawer = (row: DeliveryStatus) => {
    setEditingId(row.id);
    setFormStatus(row.status);
    setFormColor(normalizeHexColor(row.color));
    setIsDrawerVisible(true);
  };

  const handleSubmit = async () => {
    if (!formStatus.trim()) {
      toast.error('Төлөвийн нэр оруулна уу');
      return;
    }
    try {
      const payload = {
        status: formStatus.trim(),
        color: normalizeHexColor(formColor),
      };

      const isEdit = editingId != null;
      const url = isEdit ? `${API}/api/status/${editingId}` : `${API}/api/status`;
      const response = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (result.success) {
        toast.success(isEdit ? 'Төлөв шинэчлэгдлээ' : 'Төлөв үүсгэгдлээ');
        await loadStatuses();
        closeDrawer();
      } else {
        toast.error(
          result.message ||
            (isEdit ? 'Төлөв засахад алдаа гарлаа' : 'Төлөв үүсгэхэд алдаа гарлаа'),
        );
      }
    } catch (err) {
      console.error('Validation or request error:', err);
      toast.error('Хадгалахад алдаа гарлаа');
    }
  };

  const closeDrawer = () => {
    setIsDrawerVisible(false);
    setEditingId(null);
    setFormStatus('');
    setFormColor(DEFAULT_STATUS_COLOR);
  };

  return (
    <AdminPage title="Төлөв">
      <AdminToolbar
        filters={
          <AdminSearchInput
            placeholder="Төлөвөөр хайх..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPagination((p) => ({ ...p, current: 1 }));
            }}
          />
        }
        actions={
          <AdminActionButton onClick={openCreateDrawer}>
            + Төлөв үүсгэх
          </AdminActionButton>
        }
      />

      <AdminTable columns={columns} data={pageData} rowKey="id" compact />

      <AdminPagination
        current={pagination.current}
        pageSize={pagination.pageSize}
        total={filteredData.length}
        onChange={(page, pageSize) => setPagination({ current: page, pageSize })}
      />

      <AdminDrawer
        title={editingId != null ? 'Төлөв засах' : 'Төлөв үүсгэх'}
        description={editingId != null ? 'Төлөвийн нэр болон badge өнгө өөрчлөнө' : undefined}
        open={isDrawerVisible}
        onClose={closeDrawer}
        onSubmit={handleSubmit}
        submitText={editingId != null ? 'Хадгалах' : 'Үүсгэх'}
        widthClass="sm:max-w-md"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="status-name">Төлөв</Label>
            <AdminInput
              id="status-name"
              placeholder="Жишээ: Шинэ"
              value={formStatus}
              onChange={(e) => setFormStatus(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="status-color">Өнгө (Badge)</Label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                id="status-color"
                type="color"
                value={normalizeHexColor(formColor)}
                onChange={(e) => setFormColor(e.target.value)}
                className="h-10 w-14 cursor-pointer rounded-md border border-input bg-card p-0.5"
                aria-label="Төлөвийн өнгө сонгох"
              />
              <span className="font-mono text-sm text-muted-foreground">{normalizeHexColor(formColor)}</span>
              <Badge
                style={{ backgroundColor: normalizeHexColor(formColor) }}
                className="border-0 text-white"
              >
                {formStatus.trim() || 'Урьдчилан харах'}
              </Badge>
            </div>
          </div>
        </div>
      </AdminDrawer>
    </AdminPage>
  );
}