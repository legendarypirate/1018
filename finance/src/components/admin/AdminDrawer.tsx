'use client';

import React from 'react';
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface AdminDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  onSubmit?: () => void;
  submitText?: string;
  submitLoading?: boolean;
  cancelText?: string;
  widthClass?: string;
}

export default function AdminDrawer({
  open,
  onClose,
  title,
  description,
  children,
  onSubmit,
  submitText = 'Хадгалах',
  submitLoading,
  cancelText = 'Болих',
  widthClass = 'sm:max-w-xl lg:max-w-2xl',
}: AdminDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent
        side="right"
        className={cn(
          'flex max-w-none flex-col gap-0 p-0 sm:w-[min(100vw,36rem)] lg:w-[min(100vw,42rem)]',
          widthClass,
        )}
      >
        <SheetHeader className="shrink-0 border-b border-[color:var(--table-row-line)] px-6 py-4 text-left">
          <SheetTitle className="text-base font-semibold">{title}</SheetTitle>
          {description ? (
            <p className="text-sm font-normal text-muted-foreground">{description}</p>
          ) : null}
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 [scrollbar-gutter:stable]">
          {children}
        </div>
        {onSubmit ? (
          <SheetFooter className="shrink-0 flex-row justify-end gap-2 border-t border-[color:var(--table-row-line)] bg-muted/20 px-6 py-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              {cancelText}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onSubmit}
              disabled={submitLoading}
              className="bg-neon/85 text-white hover:bg-neon"
            >
              {submitLoading ? 'Хадгалж байна...' : submitText}
            </Button>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}