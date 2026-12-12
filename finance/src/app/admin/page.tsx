'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

type Status = {
  id: number;
  status: string;
  color: string | null;
};

export default function Dashboard() {
  const router = useRouter();

  const [statuses, setStatuses] = useState<Status[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);

  const fetchStatusesAndCounts = async (merchant_id: number | null) => {
    try {
      const statusRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/status`);
      const statusJson = await statusRes.json();
      const statusList: Status[] = statusJson.data;

      let countUrl = `${process.env.NEXT_PUBLIC_API_URL}/api/delivery/delivery-status-counts`;
      if (merchant_id) {
        countUrl += `?merchant_id=${merchant_id}`;
      }

      const countRes = await fetch(countUrl);
      const countJson = await countRes.json();
      const countData: Record<number, number> = countJson.data || {};

      setStatuses(statusList);
      setCounts(countData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Хянах самбар';
    const userData = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
    const parsedUser = userData ? JSON.parse(userData) : null;
    const merchant_id = parsedUser?.role === 2 ? parsedUser.id : null;
    void fetchStatusesAndCounts(merchant_id);
  }, []);

  return (
    <div className="space-y-4 text-foreground">
      <h1 className="text-lg font-semibold tracking-tight">
        Хүргэлтийн төлөвийн хяналтын самбар
      </h1>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-neon" aria-label="Ачааллаж байна" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {statuses.map((status) => {
            const accent = status.color || '#21cda8';
            const count = counts[status.id] || 0;
            return (
              <button
                key={status.id}
                type="button"
                onClick={() => router.push(`/admin/delivery?status_ids=${status.id}`)}
                className={cn(
                  'overflow-hidden rounded-lg border border-[color:var(--table-row-line)] bg-card text-left shadow-sm',
                  'transition-colors hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon/40',
                )}
                style={{ borderLeftWidth: 4, borderLeftColor: accent }}
              >
                <div className="border-b border-[color:var(--table-row-line)] bg-[color:var(--table-header-bg)] px-3 py-2.5">
                  <span className="text-sm font-semibold text-foreground">{status.status}</span>
                </div>
                <div className="px-3 py-5 text-center">
                  <span className="text-4xl font-bold tabular-nums" style={{ color: accent }}>
                    {count}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}