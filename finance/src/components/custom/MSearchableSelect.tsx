'use client';

import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { mFieldTriggerClass } from './MFields';
import type { MSelectOption } from './MFields';

export interface MSearchableSelectProps {
  options: MSelectOption[];
  value?: string | null;
  onValueChange?: (value: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  allowClear?: boolean;
  emptyValue?: string;
  searchPlaceholder?: string;
}

export function MSearchableSelect({
  options,
  value,
  onValueChange,
  placeholder = 'Сонгоно уу',
  disabled,
  className,
  triggerClassName,
  allowClear,
  emptyValue = '__all__',
  searchPlaceholder = 'Хайх…',
}: MSearchableSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');

  const hasValue = value != null && value !== '';
  const selected = options.find((o) => o.value === value);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const pick = (next: string | null) => {
    onValueChange?.(next);
    setOpen(false);
    setQuery('');
  };

  return (
    <Popover open={open} onOpenChange={(o) => {
      setOpen(o);
      if (!o) setQuery('');
    }}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            'w-full justify-between font-normal',
            mFieldTriggerClass,
            !hasValue && 'text-muted-foreground',
            triggerClassName,
            className,
          )}
        >
          <span className="truncate">{hasValue ? selected?.label ?? value : placeholder}</span>
          <ChevronDown className="ml-1 h-3.5 w-3.5 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="z-[200] w-[var(--radix-popover-trigger-width)] min-w-[16rem] p-2"
        align="start"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
          className={cn(mFieldTriggerClass, 'mb-2 h-8')}
          autoFocus
        />
        <ul className="max-h-64 overflow-auto rounded-md border border-border text-sm">
          {allowClear ? (
            <li>
              <button
                type="button"
                className={cn(
                  'flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-muted/60',
                  !hasValue && 'bg-muted/40',
                )}
                onClick={() => pick(null)}
              >
                <Check className={cn('h-3.5 w-3.5', hasValue ? 'opacity-0' : 'opacity-100')} />
                {placeholder}
              </button>
            </li>
          ) : null}
          {filtered.length === 0 ? (
            <li className="px-2 py-2 text-muted-foreground">Олдсонгүй</li>
          ) : (
            filtered.map((option) => (
              <li key={option.value}>
                <button
                  type="button"
                  disabled={option.disabled}
                  className={cn(
                    'flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-muted/60 disabled:opacity-50',
                    value === option.value && 'bg-muted/40',
                  )}
                  onClick={() => pick(option.value)}
                >
                  <Check
                    className={cn('h-3.5 w-3.5 shrink-0', value === option.value ? 'opacity-100' : 'opacity-0')}
                  />
                  <span className="truncate">{option.label}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}