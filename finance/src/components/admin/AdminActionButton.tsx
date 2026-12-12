'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { adminFieldSm } from './admin-field-styles';

export interface AdminActionButtonProps extends React.ComponentProps<typeof Button> {
  showPlus?: boolean;
  /** Match filter toolbar height (sm) */
  compact?: boolean;
}

export default function AdminActionButton({
  children,
  showPlus = true,
  compact = true,
  className,
  size,
  ...props
}: AdminActionButtonProps) {
  return (
    <Button
      size={size ?? (compact ? 'sm' : 'default')}
      className={cn('gap-1 shrink-0', compact && adminFieldSm, className)}
      {...props}
    >
      {showPlus ? <Plus className="h-3.5 w-3.5" /> : null}
      {children}
    </Button>
  );
}