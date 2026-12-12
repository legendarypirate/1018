'use client';

import { useEffect } from 'react';
import { AdminPage } from '@/components/admin';

export default function LogPage() {
  useEffect(() => {
    document.title = 'Лог';
  }, []);

  return (
    <AdminPage title="Лог" subtitle="Системийн бүртгэл — удахгүй">
      <p className="text-sm text-muted-foreground">Энэ хэсэг хөгжүүлэгдэж байна.</p>
    </AdminPage>
  );
}