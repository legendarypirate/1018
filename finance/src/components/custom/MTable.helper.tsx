'use client';

import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MTableHead } from './MTable';

export type SortDirection = 'asc' | 'desc';

type SortHeadProps<TField extends string> = {
  field: TField;
  label: string;
  sortBy?: TField;
  sortOrder?: SortDirection;
  onSort?: (field: TField) => void;
  className?: string;
};

export function SortHead<TField extends string>({
  field,
  label,
  sortBy,
  sortOrder,
  onSort,
  className,
}: SortHeadProps<TField>) {
  if (!onSort) {
    return <MTableHead className={className}>{label}</MTableHead>;
  }

  const active = sortBy === field;
  const Icon = !active ? ChevronsUpDownIcon : sortOrder === 'asc' ? ArrowUpIcon : ArrowDownIcon;

  return (
    <MTableHead className={className}>
      <button
        type="button"
        onClick={() => onSort(field)}
        className="inline-flex cursor-pointer items-center gap-1 transition-colors hover:text-foreground"
      >
        {label}
        <Icon className={cn('size-3', active ? '' : 'opacity-50')} />
      </button>
    </MTableHead>
  );
}

type StatusBadgeProps = {
  active: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
};

export function StatusBadge({
  active,
  activeLabel = 'Идэвхитэй',
  inactiveLabel = 'Идэвхгүй',
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-xs font-medium',
        active ? 'bg-neon/10 text-neon' : 'bg-muted text-muted-foreground',
      )}
    >
      {active ? activeLabel : inactiveLabel}
    </span>
  );
}

export { cardClass } from './MCard';