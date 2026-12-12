'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AdminPage,
  AdminToolbar,
  AdminActionButton,
  AdminTable,
  AdminTableActions,
  AdminDrawer,
  AdminInput,
} from '@/components/admin';
import type { AdminTableColumn } from '@/components/admin/AdminTable';
import { MInput, MSelect } from '@/components/custom';

const DRIVER_ROLE_ID = 3;
const API = process.env.NEXT_PUBLIC_API_URL || '';

interface User {
  id: number;
  username: string;
  email: string;
  phone: string;
  role_id: number;
  is_active: boolean;
  createdAt: string;
  updatedAt: string;
}

const emptyForm = () => ({
  username: '',
  email: '',
  phone: '',
  role_id: '',
  password: '',
});

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/user`);
      const result = await res.json();
      if (result.success) {
        setUsers(
          result.data.map((u: User) => ({
            ...u,
            role_id: Number(u.role_id),
            is_active: u.is_active !== false,
          })),
        );
      } else {
        toast.error(result.message || 'Хэрэглэгч ачаалахад алдаа гарлаа');
      }
    } catch (err) {
      console.error('Fetch error:', err);
      toast.error('Хэрэглэгч ачаалахад алдаа гарлаа');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Хэрэглэгч';
    void fetchData();
  }, []);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`${API}/api/user/${deleteTarget.id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        toast.error(json.message || 'Устгахад алдаа гарлаа');
        return;
      }
      toast.success('Амжилттай устгалаа');
      setDeleteTarget(null);
      await fetchData();
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleActive = async (record: User, checked: boolean) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === record.id ? { ...u, is_active: checked } : u)),
    );

    try {
      const res = await fetch(`${API}/api/user/${record.id}/active`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: checked }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        toast.error(json.message || 'Төлөв өөрчлөхөд алдаа гарлаа');
        await fetchData();
        return;
      }
      toast.success(checked ? 'Жолооч идэвхжлээ' : 'Жолооч идэвхгүй боллоо');
      await fetchData();
    } catch (err) {
      console.error(err);
      toast.error('Төлөв өөрчлөхөд алдаа гарлаа');
      await fetchData();
    }
  };

  const handleDrawerClose = () => {
    setDrawerVisible(false);
    setForm(emptyForm());
  };

  const handleFormSubmit = async () => {
    if (!form.username.trim()) {
      toast.error('Username оруулна уу');
      return;
    }
    if (!form.role_id) {
      toast.error('Role сонгоно уу');
      return;
    }
    if (!form.password) {
      toast.error('Please enter a password');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API}/api/user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.username.trim(),
          email: form.email.trim() || undefined,
          phone: form.phone.trim() || undefined,
          role_id: Number(form.role_id),
          password: form.password,
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        toast.success('Хэрэглэгч амжилттай үүслээ');
        await fetchData();
        handleDrawerClose();
      } else {
        toast.error(result.message || 'Алдаа гарлаа');
      }
    } catch (error) {
      console.error('Validation or request failed:', error);
      toast.error('Хэлбэр буруу байна');
    } finally {
      setSubmitting(false);
    }
  };

  const visibleUsers = [...users]
    .filter((u) => Number(u.role_id) !== DRIVER_ROLE_ID || u.is_active !== false)
    .sort((a, b) => {
      if (Number(a.role_id) === DRIVER_ROLE_ID && Number(b.role_id) !== DRIVER_ROLE_ID) return -1;
      if (Number(a.role_id) !== DRIVER_ROLE_ID && Number(b.role_id) === DRIVER_ROLE_ID) return 1;
      return a.username.localeCompare(b.username);
    });

  const roleLabel = (role_id: number) => {
    const roles: Record<number, string> = {
      1: 'admin',
      2: 'customer',
      3: 'driver',
    };
    return roles[Number(role_id)] || `Role ${role_id}`;
  };

  const columns: AdminTableColumn<User>[] = [
    { key: 'username', title: 'Username', dataIndex: 'username' },
    { key: 'email', title: 'Email', dataIndex: 'email' },
    { key: 'phone', title: 'Phone', dataIndex: 'phone' },
    {
      key: 'role',
      title: 'Role',
      render: (row) => roleLabel(row.role_id),
    },
    {
      key: 'is_active',
      title: 'Төлөв',
      render: (record) => {
        if (Number(record.role_id) !== DRIVER_ROLE_ID) return '—';
        return (
          <Button
            type="button"
            size="sm"
            variant={record.is_active ? 'outline' : 'default'}
            onClick={() => handleToggleActive(record, !record.is_active)}
          >
            {record.is_active ? 'Идэвхгүй болгох' : 'Идэвхжүүлэх'}
          </Button>
        );
      },
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (record) => (
        <AdminTableActions
          onEdit={() => toast.info(`Edit ${record.username} — удахгүй`)}
          onDelete={() => setDeleteTarget(record)}
        />
      ),
    },
  ];

  return (
    <AdminPage
      title="Хэрэглэгч"
      extra={
        <AdminActionButton onClick={() => setDrawerVisible(true)}>Хэрэглэгч үүсгэх</AdminActionButton>
      }
    >
      <AdminToolbar />
      <AdminTable columns={columns} data={visibleUsers} rowKey="id" loading={loading} />

      <AdminDrawer
        open={drawerVisible}
        onClose={handleDrawerClose}
        title="Хэрэглэгч үүсгэх"
        onSubmit={handleFormSubmit}
        submitLoading={submitting}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Username</Label>
            <MInput
              value={form.username}
              onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
              placeholder="Username"
            />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <MInput
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="Email"
            />
          </div>
          <div className="space-y-2">
            <Label>Phone</Label>
            <MInput
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="Phone"
            />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <MSelect
              value={form.role_id || null}
              onValueChange={(v) => setForm((f) => ({ ...f, role_id: v ?? '' }))}
              placeholder="Select role"
              options={[
                { value: '2', label: 'Customer' },
                { value: '3', label: 'Driver' },
              ]}
            />
          </div>
          <div className="space-y-2">
            <Label>Password</Label>
            <AdminInput
              type="password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="Password"
            />
          </div>
        </div>
      </AdminDrawer>

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Устгахдаа итгэлтэй байна уу?</DialogTitle>
            <p className="text-sm text-muted-foreground">
              {deleteTarget ? `"${deleteTarget.username}" устгах` : ''}
            </p>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Үгүй
            </Button>
            <Button type="button" variant="destructive" disabled={deleting} onClick={handleDeleteConfirm}>
              Тийм
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}