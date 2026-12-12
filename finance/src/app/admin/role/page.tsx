'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import {
  AdminPage,
  AdminToolbar,
  AdminActionButton,
  AdminTable,
  AdminDrawer,
} from '@/components/admin';
import type { AdminTableColumn } from '@/components/admin/AdminTable';
import { MCheckbox } from '@/components/custom';

interface Role {
  id: number;
  name: string;
  createdAt: string;
  updatedAt: string;
}

interface Permission {
  id: number;
  module: string;
  action: string;
}

const API = process.env.NEXT_PUBLIC_API_URL || '';

export default function RolePermissionPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [rolePermissions, setRolePermissions] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Эрхийн зохицуулалт';
    void fetchRoles();
    void fetchPermissions();
  }, []);

  const fetchRoles = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/role`);
      const result = await res.json();
      if (result.success) setRoles(result.data);
      else toast.error('Failed to load roles');
    } catch (err) {
      console.error('Error fetching roles:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPermissions = async () => {
    try {
      const res = await fetch(`${API}/api/permission`);
      const result = await res.json();
      if (result.success) setPermissions(result.data);
      else toast.error('Failed to load permissions');
    } catch (err) {
      console.error('Error fetching permissions:', err);
    }
  };

  const openPermissionDrawer = async (role: Role) => {
    setSelectedRole(role);
    setDrawerVisible(true);
    try {
      const res = await fetch(`${API}/api/role_permission/${role.id}`);
      const result = await res.json();
      if (result.success && Array.isArray(result.data)) {
        const permissionIds = result.data.map((p: Permission) => p.id);
        setRolePermissions(permissionIds);
      }
    } catch (err) {
      console.error('Failed to fetch role permissions', err);
    }
  };

  const closeDrawer = () => {
    setDrawerVisible(false);
    setSelectedRole(null);
    setRolePermissions([]);
  };

  const handleSubmit = async () => {
    if (!selectedRole) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API}/api/role_permission/${selectedRole.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions: rolePermissions }),
      });
      const result = await res.json();
      if (res.ok) {
        toast.success('Permissions updated');
        closeDrawer();
      } else {
        toast.error(result.message || 'Failed to update permissions');
      }
    } catch {
      toast.error('Error submitting permissions');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: AdminTableColumn<Role>[] = [
    { key: 'name', title: 'Role', dataIndex: 'name' },
    {
      key: 'actions',
      title: 'Actions',
      render: (record) => (
        <AdminActionButton showPlus={false} onClick={() => openPermissionDrawer(record)}>
          Edit Permissions
        </AdminActionButton>
      ),
    },
  ];

  return (
    <AdminPage title="Role Permissions">
      <AdminToolbar />
      <AdminTable columns={columns} data={roles} rowKey="id" loading={loading} />

      <AdminDrawer
        open={drawerVisible}
        onClose={closeDrawer}
        title={selectedRole ? `Edit Permissions: ${selectedRole.name}` : 'Edit Permissions'}
        onSubmit={handleSubmit}
        submitText="Save Permissions"
        submitLoading={submitting}
        widthClass="sm:max-w-lg"
      >
        <div className="space-y-4">
          <Label className="text-sm font-medium">Permissions</Label>
          <div className="space-y-3">
            {permissions.map((p) => (
              <MCheckbox
                key={p.id}
                id={`perm-${p.id}`}
                checked={rolePermissions.includes(p.id)}
                onCheckedChange={(checked) => {
                  if (checked) {
                    setRolePermissions((prev) => [...prev, p.id]);
                  } else {
                    setRolePermissions((prev) => prev.filter((id) => id !== p.id));
                  }
                }}
                label={`${p.module} - ${p.action}`}
              />
            ))}
          </div>
        </div>
      </AdminDrawer>
    </AdminPage>
  );
}