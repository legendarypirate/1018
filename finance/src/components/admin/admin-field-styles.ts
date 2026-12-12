import { cn } from '@/lib/utils';

/** Shared filter toolbar control height and typography */
export const adminFieldSm = cn(
  'h-8 text-xs shadow-none',
);

export const adminFieldDefault = cn(
  'h-9 text-sm shadow-sm',
);

/** Typical fixed widths for toolbar filters (one row) */
export const adminFilterWidths = {
  search: 'w-[132px] shrink-0 sm:w-[148px]',
  select: 'w-[132px] shrink-0',
  date: 'w-[132px] shrink-0',
} as const;

export function adminInputBase(size: 'sm' | 'default' = 'default') {
  return cn(
    'flex w-full rounded-md border border-input bg-background px-2.5 transition-colors',
    'placeholder:text-muted-foreground',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0',
    'disabled:cursor-not-allowed disabled:opacity-50',
    size === 'sm' ? adminFieldSm : adminFieldDefault,
  );
}

export function adminSelectTriggerBase(size: 'sm' | 'default' = 'sm') {
  return cn(
    'border-input bg-background shadow-none',
    size === 'sm' ? adminFieldSm : adminFieldDefault,
  );
}