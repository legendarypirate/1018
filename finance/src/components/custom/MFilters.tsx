'use client';

import * as React from 'react';
import { ListFilter, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { MDatepicker } from './MDatepicker';
import { MInput, MSelect } from './MFields';
import { MSearchableSelect } from './MSearchableSelect';

export interface FilterOption {
  label: string;
  value: string;
}

type FilterFieldBase = {
  key: string;
  label: string;
  placeholder?: string;
  className?: string;
};

export type FilterField =
  | (FilterFieldBase & { type: 'text' })
  | (FilterFieldBase & { type: 'select'; options: FilterOption[]; searchable?: boolean })
  | (FilterFieldBase & { type: 'ymd-date' });

export interface MFiltersProps {
  fields: FilterField[];
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  onSearch: () => void;
  onClear: () => void;
  hasActiveFilters?: boolean;
  title?: string;
  searchLabel?: string;
  clearLabel?: string;
  className?: string;
  children?: React.ReactNode;
  /** Tight 1–2 row toolbar (no field labels, placeholders only). */
  dense?: boolean;
  /** When true, hide the manual search button (filters apply as you type / change). */
  liveSearch?: boolean;
}

export function MFilters({
  fields,
  values,
  onChange,
  onSearch,
  onClear,
  hasActiveFilters = false,
  title = 'Хайлт хийх',
  searchLabel = 'Хайх',
  clearLabel = 'Цэвэрлэх',
  className,
  children,
  dense = false,
  liveSearch = false,
}: MFiltersProps) {
  const actions = (
    <div className="flex shrink-0 items-center gap-1.5">
      {!liveSearch ? (
        <Button
          type="button"
          onClick={onSearch}
          size="sm"
          className="h-8 cursor-pointer gap-1.5 bg-[color:var(--neon-green-dim)] px-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[color:var(--neon-green)]"
        >
          <Search className="size-3.5" />
          {searchLabel}
        </Button>
      ) : null}
      {hasActiveFilters ? (
        <Button
          type="button"
          variant="secondary"
          onClick={onClear}
          size="sm"
          className="h-8 gap-1 px-2 text-xs text-muted-foreground"
        >
          <X className="size-3.5" />
          <span className="hidden sm:inline">{clearLabel}</span>
        </Button>
      ) : null}
    </div>
  );

  if (dense) {
    return (
      <div
        className={cn(
          'flex w-full flex-col gap-1.5 rounded-lg border border-[color:var(--neon-border)]/50 bg-muted/30 px-2 py-2',
          className,
        )}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <ListFilter className="size-3.5 shrink-0 text-[color:var(--neon-green-dim)]" aria-hidden />
          {fields.map((field) => (
            <FilterFieldControl
              key={field.key}
              dense
              field={field}
              value={values[field.key]}
              onChange={onChange}
              onSearch={onSearch}
            />
          ))}
          {children}
          <div className="flex shrink-0 items-center gap-1.5 max-sm:w-full max-sm:justify-end sm:ml-auto">
            {actions}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex w-full flex-col gap-3 rounded-lg border border-[color:var(--neon-border)]/50 bg-muted/30 p-3', className)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <ListFilter className="size-4 shrink-0 text-neon/80" />
          <span>{title}</span>
        </div>
        {actions}
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {fields.map((field) => (
          <FilterFieldControl
            key={field.key}
            field={field}
            value={values[field.key]}
            onChange={onChange}
            onSearch={onSearch}
          />
        ))}
      </div>

      {children}
    </div>
  );
}

const denseFieldWidth = 'w-[128px] shrink-0 sm:w-[136px]';

function denseWidthForField(field: FilterField) {
  return field.className ?? denseFieldWidth;
}

function FilterFieldControl({
  field,
  value,
  onChange,
  onSearch,
  dense,
}: {
  field: FilterField;
  value: unknown;
  onChange: (key: string, value: unknown) => void;
  onSearch: () => void;
  dense?: boolean;
}) {
  const placeholder =
    field.placeholder ?? (dense ? field.label : undefined);

  const control = (
    <>
      {field.type === 'text' && (
        <MInput
          aria-label={field.label}
          placeholder={placeholder}
          value={(value as string | undefined) ?? ''}
          onChange={(e) => onChange(field.key, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSearch();
          }}
          className={dense ? denseWidthForField(field) : undefined}
        />
      )}
      {field.type === 'select' &&
        (field.searchable ? (
          <MSearchableSelect
            className={dense ? denseWidthForField(field) : undefined}
            triggerClassName={dense ? denseWidthForField(field) : undefined}
            options={field.options}
            value={(value as string | null | undefined) ?? null}
            onValueChange={(next) => onChange(field.key, next)}
            placeholder={field.placeholder ?? field.label}
            allowClear
            searchPlaceholder={`${field.label} хайх…`}
          />
        ) : (
          <MSelect
            className={dense ? denseFieldWidth : undefined}
            triggerClassName={dense ? denseFieldWidth : undefined}
            options={field.options}
            value={(value as string | null | undefined) ?? null}
            onValueChange={(next) => onChange(field.key, next)}
            placeholder={field.placeholder ?? field.label}
            allowClear
          />
        ))}
      {field.type === 'ymd-date' && (
        <MDatepicker
          value={(value as string | undefined) ?? ''}
          onChange={(ymd) => onChange(field.key, ymd)}
          placeholder={field.placeholder ?? 'yyyy.mm.dd'}
          className={cn(dense ? denseFieldWidth : 'w-full')}
        />
      )}
    </>
  );

  if (dense) {
    return <div className={cn('shrink-0', field.className)}>{control}</div>;
  }

  return (
    <div className={cn('flex flex-col gap-1.5', field.className)}>
      <Label className="text-xs font-medium text-muted-foreground">{field.label}</Label>
      {control}
    </div>
  );
}