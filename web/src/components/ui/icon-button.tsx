import * as React from 'react';
import { type VariantProps } from 'class-variance-authority';
import { Button, type ButtonProps, buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

type IconButtonVariant = VariantProps<typeof buttonVariants>['variant'];
type IconButtonSize = Extract<VariantProps<typeof buttonVariants>['size'], 'icon' | 'icon-sm'>;

export interface IconButtonProps extends Omit<ButtonProps, 'size' | 'variant' | 'aria-label'> {
  label: string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, variant = 'ghost', size = 'icon', className, children, title, type = 'button', ...props }, ref) => (
    <Button
      ref={ref}
      type={type}
      variant={variant}
      size={size}
      aria-label={label}
      title={title ?? label}
      className={cn('shrink-0 rounded-xl', className)}
      {...props}
    >
      {children}
    </Button>
  )
);

IconButton.displayName = 'IconButton';
