'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { adminFilterWidths, adminInputBase } from './admin-field-styles';

export type AdminInputSize = 'sm' | 'default';

export interface AdminInputProps extends React.ComponentProps<'input'> {
  inputSize?: AdminInputSize;
  /** Preset width for toolbar filters */
  fieldWidth?: keyof typeof adminFilterWidths | false;
}

const AdminInput = React.forwardRef<HTMLInputElement, AdminInputProps>(
  ({ className, inputSize = 'default', fieldWidth = false, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        adminInputBase(inputSize),
        fieldWidth ? adminFilterWidths[fieldWidth] : undefined,
        type === 'date' && 'appearance-none [&::-webkit-calendar-picker-indicator]:opacity-60',
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);
AdminInput.displayName = 'AdminInput';

export default AdminInput;