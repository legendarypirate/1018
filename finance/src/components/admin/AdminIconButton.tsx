'use client';

import React from 'react';
import { History, ImageIcon, Pencil, Trash2, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export type AdminIconButtonVariant = 'edit' | 'delete' | 'history' | 'image';

const variantMeta: Record<
  AdminIconButtonVariant,
  { Icon: LucideIcon; label: string; buttonVariant: 'secondary' | 'destructive' | 'outline' }
> = {
  edit: { Icon: Pencil, label: 'Засах', buttonVariant: 'secondary' },
  delete: { Icon: Trash2, label: 'Устгах', buttonVariant: 'destructive' },
  history: { Icon: History, label: 'Түүх', buttonVariant: 'secondary' },
  image: { Icon: ImageIcon, label: 'Зураг', buttonVariant: 'outline' },
};

export interface AdminIconButtonProps extends Omit<React.ComponentProps<typeof Button>, 'variant'> {
  variant?: AdminIconButtonVariant;
}

export default function AdminIconButton({
  variant = 'edit',
  className,
  ...props
}: AdminIconButtonProps) {
  const meta = variantMeta[variant];
  const { Icon, label, buttonVariant } = meta;
  return (
    <Button
      type="button"
      size="icon"
      variant={buttonVariant}
      className={cn(
        'h-8 w-8 shrink-0',
        variant === 'image' && 'border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400',
        className,
      )}
      aria-label={label}
      title={label}
      {...props}
    >
      <Icon className="h-3.5 w-3.5" />
    </Button>
  );
}