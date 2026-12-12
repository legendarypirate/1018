'use client';
// app/admin/delivery/page.tsx
import { Suspense } from 'react';
import dynamic from 'next/dynamic';
// ⚡ make sure the heavy client code only runs in the browser
const DeliveryClient = dynamic(() => import('./DeliveryClient'), { ssr: false });

export default function DeliveryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
          Ачааллаж байна…
        </div>
      }
    >
      <DeliveryClient />
    </Suspense>
  );
}
