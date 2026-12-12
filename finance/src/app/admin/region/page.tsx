'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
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

interface Region {
  id: number;
  name: string;
  createdAt?: string;
}

const API = process.env.NEXT_PUBLIC_API_URL || '';

export default function RegionPage() {
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [regionData, setRegionData] = useState<Region[]>([]);
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });
  const [formName, setFormName] = useState('');

  const loadRegions = async () => {
    try {
      const res = await fetch(`${API}/api/region`);
      const result = await res.json();
      if (result.success) {
        setRegionData(result.data);
      }
    } catch (error) {
      console.error('Error fetching regions:', error);
      toast.error('Бүс ачааллахад алдаа гарлаа');
    }
  };

  useEffect(() => {
    document.title = 'Бүс';
    loadRegions();
  }, []);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return regionData;
    return regionData.filter((row) => row.name.toLowerCase().includes(q));
  }, [regionData, search]);

  const pageData = useMemo(() => {
    const start = (pagination.current - 1) * pagination.pageSize;
    return filteredData.slice(start, start + pagination.pageSize);
  }, [filteredData, pagination]);

  const columns: AdminTableColumn<Region>[] = [
    {
      key: 'createdAt',
      title: 'Үүссэн огноо',
      render: (row) =>
        row.createdAt ? dayjs(row.createdAt).format('YYYY-MM-DD hh:mm A') : '—',
    },
    { key: 'name', title: 'Бүс', dataIndex: 'name' },
    {
      key: 'actions',
      title: 'Үйлдэл',
      className: 'w-[100px]',
      render: (row) => (
        <AdminTableActions
          onEdit={() => toast.info(`Засвар: ${row.name}`)}
          onDelete={() => handleDelete(row.id)}
        />
      ),
    },
  ];

  const handleDelete = async (id: number) => {
    if (!window.confirm('Энэ бүсийг устгах уу?')) return;
    try {
      const response = await fetch(`${API}/api/region/${id}`, { method: 'DELETE' });
      if (response.ok) {
        toast.success('Устгагдлаа');
        await loadRegions();
      } else {
        toast.error('Устгахад алдаа гарлаа');
      }
    } catch (error) {
      console.error('Error deleting:', error);
      toast.error('Устгахад алдаа гарлаа');
    }
  };

  const handleSubmit = async () => {
    if (!formName.trim()) {
      toast.error('Бүсийн нэр оруулна уу');
      return;
    }
    try {
      const response = await fetch(`${API}/api/region`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: formName.trim() }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success('Бүс үүслээ');
        await loadRegions();
        setFormName('');
        setIsDrawerVisible(false);
      } else {
        toast.error(result.message || 'Бүс үүсгэхэд алдаа гарлаа');
      }
    } catch (err) {
      console.error('Validation or request error:', err);
    }
  };

  const closeDrawer = () => {
    setIsDrawerVisible(false);
    setFormName('');
  };

  return (
    <AdminPage title="Бүс">
      <AdminToolbar
        filters={
          <AdminSearchInput
            placeholder="Бүсээр хайх..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPagination((p) => ({ ...p, current: 1 }));
            }}
          />
        }
        actions={
          <AdminActionButton onClick={() => setIsDrawerVisible(true)}>
            + Бүс үүсгэх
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
        title="Бүс үүсгэх"
        open={isDrawerVisible}
        onClose={closeDrawer}
        onSubmit={handleSubmit}
        submitText="Үүсгэх"
        widthClass="sm:max-w-md"
      >
        <div className="space-y-2">
          <Label htmlFor="region-name">Бүс</Label>
          <AdminInput
            id="region-name"
            placeholder="Бүс оруулах"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
          />
        </div>
      </AdminDrawer>
    </AdminPage>
  );
}