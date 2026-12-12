'use client';

import React from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type AdminStatusBadgeState = 'active' | 'inactive';

export interface AdminStatusBadgeProps {
  state: AdminStatusBadgeState;
  label?: string;
  className?: string;
}

export default function AdminStatusBadge({ state, label, className }: AdminStatusBadgeProps) {
  const text = label ?? (state === 'active' ? 'Идэвхтэй' : 'Идэвхгүй');
  return (
    <Badge variant={state === 'active' ? 'success' : 'secondary'} className={cn(className)}>
      {text}
    </Badge>
  );
}