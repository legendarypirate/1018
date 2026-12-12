'use client';

import * as React from 'react';
import type { VariantProps } from 'class-variance-authority';
import { History } from 'lucide-react';

import { Button, buttonVariants } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { Icons } from '@/utils/icons';

type ButtonProps = React.ComponentProps<typeof Button>;
type IconName = keyof typeof Icons;
type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;

export interface ActionButtonProps extends Omit<ButtonProps, 'children' | 'variant' | 'title'> {
  text?: string | false;
  icon?: IconName | false;
  variant?: ButtonVariant;
  tooltip?: boolean | string;
}

interface BaseActionButtonProps extends ActionButtonProps {
  defaultText: string;
  defaultIcon: IconName;
  defaultVariant?: ButtonVariant;
  defaultTooltip: string;
}

function ActionButton({
  text,
  icon,
  defaultText,
  defaultIcon,
  defaultVariant = 'default',
  defaultTooltip,
  tooltip = true,
  variant,
  size,
  className,
  ...props
}: BaseActionButtonProps) {
  const showText = text !== false;
  const showIcon = icon !== false;
  const Icon = icon ? Icons[icon] : Icons[defaultIcon];
  const label = typeof text === 'string' ? text : defaultText;

  const button = (
    <Button
      variant={variant ?? defaultVariant}
      size={size ?? (showText ? 'sm' : 'icon-sm')}
      aria-label={showText ? undefined : label}
      className={cn(className, 'cursor-pointer shadow-sm')}
      {...props}
    >
      {showIcon ? <Icon className="h-4 w-4" /> : null}
      {showText ? label : null}
    </Button>
  );

  if (tooltip === false) return button;

  const tip = typeof tooltip === 'string' ? tooltip : defaultTooltip;

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="top">{tip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

const neonClass = cn('bg-neon/80 text-white hover:bg-neon/90', 'focus-visible:ring-neon/40');

const dangerClass = cn('bg-red-500 text-white hover:bg-red-600', 'focus-visible:ring-red-500/30');

export function CreateButton({ className, variant = 'default', tooltip = true, ...props }: ActionButtonProps) {
  return (
    <ActionButton
      defaultText="Үүсгэх"
      defaultIcon="plus"
      defaultVariant="default"
      defaultTooltip="Үүсгэх"
      variant={variant}
      tooltip={tooltip}
      className={cn(variant === 'default' && neonClass, className)}
      {...props}
    />
  );
}

export function EditButton({ className, variant = 'outline', tooltip = true, ...props }: ActionButtonProps) {
  return (
    <ActionButton
      defaultText="Засах"
      defaultIcon="squarePen"
      defaultVariant="outline"
      defaultTooltip="Засах"
      variant={variant}
      tooltip={tooltip}
      className={cn(className, 'text-muted-foreground')}
      {...props}
    />
  );
}

export function DeleteButton({ className, variant = 'default', tooltip = true, ...props }: ActionButtonProps) {
  return (
    <ActionButton
      defaultText="Устгах"
      defaultIcon="trash2"
      defaultVariant="default"
      defaultTooltip="Устгах"
      variant={variant}
      tooltip={tooltip}
      className={cn(variant === 'default' && dangerClass, className)}
      {...props}
    />
  );
}

export function ViewButton({ className, variant = 'outline', tooltip = true, ...props }: ActionButtonProps) {
  return (
    <ActionButton
      defaultText="Харах"
      defaultIcon="eye"
      defaultVariant="outline"
      defaultTooltip="Харах"
      variant={variant}
      tooltip={tooltip}
      className={cn(className, 'text-muted-foreground')}
      {...props}
    />
  );
}

export function ExportButton({ className, variant = 'outline', tooltip = true, ...props }: ActionButtonProps) {
  return (
    <ActionButton
      defaultText="Template"
      defaultIcon="download"
      defaultVariant="outline"
      defaultTooltip="Excel загвар"
      variant={variant}
      tooltip={tooltip}
      className={cn(className, 'text-muted-foreground')}
      {...props}
    />
  );
}

export function ImportButton({ className, variant = 'outline', tooltip = true, ...props }: ActionButtonProps) {
  return (
    <ActionButton
      defaultText="Excel"
      defaultIcon="upload"
      defaultVariant="outline"
      defaultTooltip="Excel импорт"
      variant={variant}
      tooltip={tooltip}
      className={cn(className, 'text-muted-foreground')}
      {...props}
    />
  );
}

export function HistoryButton({
  className,
  tooltip = true,
  ...props
}: Omit<ButtonProps, 'children'> & { tooltip?: boolean | string }) {
  const button = (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      aria-label="Түүх"
      className={cn('cursor-pointer text-muted-foreground shadow-sm', className)}
      {...props}
    >
      <History className="h-4 w-4" />
    </Button>
  );
  if (tooltip === false) return button;
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="top">Түүх</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}