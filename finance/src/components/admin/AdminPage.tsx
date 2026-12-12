'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface AdminPageProps {
  title: string;
  subtitle?: string;
  extra?: React.ReactNode;
  /** Compact toolbar row below global header (title + controls in one line). */
  header?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export default function AdminPage({ title, subtitle, extra, header, children, className }: AdminPageProps) {
  if (header) {
    return (
      <div className={cn('space-y-3 pb-12', className)}>
        <div className="flex flex-col gap-2 border-b border-border pb-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-2">
          <h1 className="shrink-0 text-base font-semibold text-foreground sm:text-lg">{title}</h1>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{header}</div>
          {extra ? <div className="flex shrink-0 items-center gap-2">{extra}</div> : null}
        </div>
        {subtitle ? <p className="-mt-1 text-xs text-muted-foreground">{subtitle}</p> : null}
        {children}
      </div>
    );
  }

  return (
    <div className={cn('space-y-4 pb-12', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div>
          <h1 className="text-base font-semibold sm:text-lg">{title}</h1>
          {subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
        {extra}
      </div>
      {children}
    </div>
  );
}