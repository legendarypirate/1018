'use client';

import React, { useState, useEffect, useMemo } from 'react';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  AdminPage,
  AdminToolbar,
  AdminActionButton,
  AdminDrawer,
} from '@/components/admin';
import {
  MInput,
  MSelect,
  MTextarea,
  MTable,
  MTableBody,
  MTableCell,
  MTableHead,
  MTableHeader,
  MTableRow,
  tableCardClass,
  TableFooter,
} from '@/components/custom';

interface Notification {
  id: number;
  type: number;
  title: string;
  body: string;
  createdAt?: string;
}

const TYPE_OPTIONS = [
  { value: '1', label: 'Харилцагч' },
  { value: '2', label: 'Жолооч' },
];

const emptyForm = () => ({ type: null as string | null, title: '', body: '' });

function typeBadge(type: number) {
  if (type === 1) {
    return (
      <Badge variant="secondary" className="border-neon/25 bg-neon/10 font-normal text-neon">
        Харилцагч
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="font-normal">
      Жолооч
    </Badge>
  );
}

export default function NotificationPage() {
  const [regionData, setRegionData] = useState<Notification[]>([]);
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10 });

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/notification`);
      const result = await res.json();
      if (result.success) {
        setRegionData(Array.isArray(result.data) ? result.data : []);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Мэдэгдэл ачааллахад алдаа гарлаа');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Масс мэдэгдэл';
    void loadNotifications();
  }, []);

  const pageData = useMemo(() => {
    const start = (pagination.current - 1) * pagination.pageSize;
    return regionData.slice(start, start + pagination.pageSize);
  }, [regionData, pagination]);

  const handleSubmit = async () => {
    if (!form.type) {
      toast.error('Төрөл сонгоно уу');
      return;
    }
    if (!form.title.trim()) {
      toast.error('Гарчиг оруулна уу');
      return;
    }
    if (!form.body.trim()) {
      toast.error('Мэдэгдэл оруулна уу');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/notification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title.trim(),
          body: form.body.trim(),
          type: Number(form.type),
        }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success('Мэдэгдэл амжилттай илгээгдлээ');
        setForm(emptyForm());
        setIsDrawerVisible(false);
        await loadNotifications();
      } else {
        toast.error(result.message || 'Илгээхэд алдаа гарлаа');
      }
    } catch (err) {
      console.error('Validation or request error:', err);
      toast.error('Илгээхэд алдаа гарлаа');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseDrawer = () => {
    setIsDrawerVisible(false);
    setForm(emptyForm());
  };

  return (
    <AdminPage title="Масс мэдэгдэл">
      <AdminToolbar
        actions={
          <AdminActionButton onClick={() => setIsDrawerVisible(true)}>
            + Мэдэгдэл илгээх
          </AdminActionButton>
        }
      />

      <div className={tableCardClass}>
        <div className="min-w-0 overflow-x-auto">
          <MTable className={loading ? 'opacity-60' : undefined}>
            <MTableHeader>
              <MTableRow className="hover:bg-transparent">
                <MTableHead className="min-w-[160px]">Үүссэн огноо</MTableHead>
                <MTableHead className="w-[120px]">Төрөл</MTableHead>
                <MTableHead className="min-w-[180px]">Гарчиг</MTableHead>
                <MTableHead>Мэдээлэл</MTableHead>
              </MTableRow>
            </MTableHeader>
            <MTableBody>
              {pageData.length === 0 ? (
                <MTableRow>
                  <MTableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                    {loading ? 'Ачааллаж байна...' : 'Мэдээлэл байхгүй'}
                  </MTableCell>
                </MTableRow>
              ) : (
                pageData.map((row) => (
                  <MTableRow key={row.id}>
                    <MTableCell className="whitespace-nowrap text-foreground">
                      {row.createdAt ? dayjs(row.createdAt).format('YYYY-MM-DD hh:mm A') : '—'}
                    </MTableCell>
                    <MTableCell>{typeBadge(row.type)}</MTableCell>
                    <MTableCell className="font-medium text-foreground">{row.title}</MTableCell>
                    <MTableCell className="max-w-md whitespace-normal text-muted-foreground">
                      {row.body}
                    </MTableCell>
                  </MTableRow>
                ))
              )}
            </MTableBody>
          </MTable>
        </div>
        <TableFooter
          total={regionData.length}
          page={pagination.current}
          totalPages={Math.max(1, Math.ceil(regionData.length / pagination.pageSize))}
          pageSize={pagination.pageSize}
          onPageChange={(page) => setPagination((p) => ({ ...p, current: page }))}
          onPageSizeChange={(pageSize) =>
            setPagination({ current: 1, pageSize })
          }
        />
      </div>

      <AdminDrawer
        title="Мэдэгдэл илгээх"
        description="Харилцагч эсвэл жолоочид масс мэдэгдэл илгээнэ"
        open={isDrawerVisible}
        onClose={handleCloseDrawer}
        onSubmit={() => void handleSubmit()}
        submitText="Үүсгэх"
        submitLoading={submitting}
        widthClass="sm:max-w-xl lg:max-w-3xl"
      >
        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              Төрөл <span className="text-destructive">*</span>
            </Label>
            <MSelect
              triggerClassName="h-10 text-sm"
              placeholder="Төрөл сонгох"
              value={form.type}
              onValueChange={(v) => setForm((p) => ({ ...p, type: v }))}
              options={TYPE_OPTIONS}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notif-title" className="text-xs text-muted-foreground">
              Гарчиг <span className="text-destructive">*</span>
            </Label>
            <MInput
              id="notif-title"
              className="h-10 text-sm"
              placeholder="Гарчиг оруулах"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notif-body" className="text-xs text-muted-foreground">
              Мэдэгдэл <span className="text-destructive">*</span>
            </Label>
            <MTextarea
              id="notif-body"
              placeholder="Мэдэгдлийн бүтэн текст оруулах..."
              value={form.body}
              onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))}
              rows={8}
              maxLength={2000}
            />
            <p className="text-right text-xs text-muted-foreground">{form.body.length} / 2000</p>
          </div>
        </div>
      </AdminDrawer>
    </AdminPage>
  );
}