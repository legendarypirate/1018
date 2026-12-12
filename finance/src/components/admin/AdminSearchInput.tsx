'use client';

import React from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import AdminInput, { type AdminInputProps } from './AdminInput';
import { adminFilterWidths } from './admin-field-styles';

export interface AdminSearchInputProps extends Omit<AdminInputProps, 'fieldWidth'> {
  containerClassName?: string;
}

export default function AdminSearchInput({
  className,
  containerClassName,
  inputSize = 'sm',
  ...props
}: AdminSearchInputProps) {
  return (
    <div className={cn('relative', adminFilterWidths.search, containerClassName)}>
      <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      <AdminInput inputSize={inputSize} className={cn('pl-8', className)} {...props} />
    </div>
  );
}