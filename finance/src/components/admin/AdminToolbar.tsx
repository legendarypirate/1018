'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface AdminToolbarProps {
  filters?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export default function AdminToolbar({ filters, actions, className }: AdminToolbarProps) {
  return (
    <div
      className={cn(
        'flex w-full flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:thin]',
        className,
      )}
    >
      {filters}
      {actions ? <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}