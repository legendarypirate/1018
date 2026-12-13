'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

/** Horizontal row dividers only — matches web_saas employee table. */
const rowLine = 'border-[color:var(--table-row-line)]';

/** Shared admin table header cell (MTable + SortHead). */
export const mTableHeadClass =
  'bg-[color:var(--table-header-bg)] px-2 py-1 text-left align-middle text-sm font-semibold whitespace-nowrap text-foreground';

function MTable({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div data-slot="table-container" className="min-w-0">
      <table
        data-slot="table"
        className={cn(
          'm-table w-full border-collapse caption-bottom text-[0.9375rem] leading-snug text-foreground [&_td]:align-middle [&_th]:align-middle',
          className,
        )}
        {...props}
      />
    </div>
  );
}

function MTableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn(
        'sticky top-0 z-20 bg-[color:var(--table-header-bg)]',
        '[&_tr]:border-b',
        rowLine,
        className,
      )}
      {...props}
    />
  );
}

function MTableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('bg-card [&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
}

function MTableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn('border-t bg-muted/40 font-medium', rowLine, '[&>tr]:last:border-b-0', className)}
      {...props}
    />
  );
}

function MTableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'border-b transition-colors hover:bg-muted/45 data-[state=selected]:bg-muted/60',
        rowLine,
        className,
      )}
      {...props}
    />
  );
}

function MTableHead({ className, ...props }: React.ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        mTableHeadClass,
        'has-[role=checkbox]:pr-0 [&_[role=checkbox]]:translate-y-0',
        className,
      )}
      {...props}
    />
  );
}

function MTableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        'px-2 py-0.5 align-middle text-[length:inherit] font-medium leading-snug text-foreground',
        'has-[role=checkbox]:pr-0 [&_[role=checkbox]]:translate-y-0',
        className,
      )}
      {...props}
    />
  );
}

function MTableCaption({ className, ...props }: React.ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('text-muted-foreground mt-2 text-xs', className)}
      {...props}
    />
  );
}

export {
  MTable,
  MTableHeader,
  MTableBody,
  MTableFooter,
  MTableHead,
  MTableRow,
  MTableCell,
  MTableCaption,
};