'use client';

import * as React from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

/** Shared neon outline / focus ring (from web_saas MFields). */
export const mFieldTriggerClass = cn(
  'h-8 rounded-md border-[color:var(--neon-border)] bg-background/80 text-xs shadow-none',
  'hover:border-neon/50',
  'focus-visible:border-neon focus-visible:ring-3 focus-visible:ring-neon/30',
);

const fieldNeonClass = cn(
  mFieldTriggerClass,
);

const selectNeonClass = cn(mFieldTriggerClass);

const checkboxNeonClass = cn(
  'border-[color:var(--neon-border)]',
  'hover:border-neon/50',
  'focus-visible:border-neon focus-visible:ring-neon/30',
  'data-[state=checked]:border-neon data-[state=checked]:bg-neon data-[state=checked]:text-white',
);

export const MInput = React.forwardRef<HTMLInputElement, React.ComponentProps<typeof Input>>(
  function MInput({ className, type, ...props }, ref) {
    return (
      <Input
        ref={ref}
        type={type}
        className={cn(fieldNeonClass, type === 'date' && 'appearance-none', className)}
        {...props}
      />
    );
  },
);

export const MTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<'textarea'>
>(function MTextarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        fieldNeonClass,
        'min-h-[140px] w-full resize-y px-3 py-2.5 text-sm leading-relaxed',
        className,
      )}
      {...props}
    />
  );
});
MTextarea.displayName = 'MTextarea';

export interface MSelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface MSelectProps {
  options: MSelectOption[];
  value?: string | null;
  onValueChange?: (value: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  allowClear?: boolean;
  emptyValue?: string;
}

export function MSelect({
  options,
  value,
  onValueChange,
  placeholder = 'Сонгоно уу',
  disabled,
  className,
  triggerClassName,
  allowClear,
  emptyValue = '__all__',
}: MSelectProps) {
  const hasValue = value != null && value !== '';
  const selectValue = hasValue ? value : allowClear ? emptyValue : undefined;

  return (
    <Select
      value={selectValue}
      onValueChange={(v) => onValueChange?.(v === emptyValue ? null : v)}
      disabled={disabled}
    >
      <SelectTrigger className={cn('w-full', selectNeonClass, triggerClassName, className)}>
        <SelectValue placeholder={placeholder} className="text-muted-foreground" />
      </SelectTrigger>
      <SelectContent>
        {allowClear ? (
          <SelectItem value={emptyValue} className="text-xs">
            {placeholder}
          </SelectItem>
        ) : null}
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled} className="text-xs">
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export interface MCheckboxProps {
  checked?: boolean | 'indeterminate';
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
  label?: React.ReactNode;
}

export function MCheckbox({
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  id,
  name,
  className,
  label,
}: MCheckboxProps) {
  const control = (
    <Checkbox
      id={id}
      name={name}
      checked={checked}
      defaultChecked={defaultChecked}
      onCheckedChange={(v) => onCheckedChange?.(v === 'indeterminate' ? false : v === true)}
      disabled={disabled}
      className={cn(checkboxNeonClass, className)}
    />
  );

  if (!label) return control;

  return (
    <Label
      htmlFor={id}
      className="flex cursor-pointer items-center gap-2 text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
    >
      {control}
      <span>{label}</span>
    </Label>
  );
}