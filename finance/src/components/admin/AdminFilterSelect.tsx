'use client';

import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { adminFilterWidths, adminSelectTriggerBase } from './admin-field-styles';
import type { AdminInputSize } from './AdminInput';

export type AdminFilterOption = { value: string; label: string };

export interface AdminFilterSelectProps {
  placeholder?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  options: AdminFilterOption[];
  className?: string;
  allowClear?: boolean;
  emptyValue?: string;
  inputSize?: AdminInputSize;
}

export default function AdminFilterSelect({
  placeholder,
  value,
  onValueChange,
  options,
  className,
  allowClear,
  emptyValue = '__all__',
  inputSize = 'sm',
}: AdminFilterSelectProps) {
  const selectValue = value && value !== '' ? value : emptyValue;
  return (
    <Select value={selectValue} onValueChange={(v) => onValueChange?.(v === emptyValue ? '' : v)}>
      <SelectTrigger
        className={cn(adminSelectTriggerBase(inputSize), adminFilterWidths.select, className)}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allowClear ? <SelectItem value={emptyValue}>{placeholder ?? 'Бүгд'}</SelectItem> : null}
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value} className="text-xs sm:text-sm">
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}