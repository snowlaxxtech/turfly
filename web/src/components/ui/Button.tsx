import * as React from 'react';
import Link from 'next/link';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold tracking-[-0.01em] transition-[color,background-color,border-color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bt-specular bg-primary text-primary-foreground hover:bg-primary/90',
        premium: 'bt-specular bg-accent text-accent-foreground hover:bg-accent/90',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        outline: 'border border-border bg-transparent text-foreground hover:bg-secondary hover:text-foreground',
        ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        glass: 'bg-white/10 text-white hover:bg-white/15',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 rounded-lg px-4 text-sm [&_svg]:size-4',
        sm: 'h-11 rounded-lg px-3 text-xs [&_svg]:size-3.5',
        lg: 'h-12 rounded-lg px-6 text-[15px] [&_svg]:size-4',
        icon: 'h-11 w-11 rounded-lg [&_svg]:size-4',
        'icon-sm': 'h-11 w-11 rounded-lg [&_svg]:size-3.5',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading, children, disabled, onPointerMove, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    const trackSpecular = variant === undefined || variant === 'default' || variant === 'premium';
    const handlePointerMove: React.PointerEventHandler<HTMLButtonElement> = (event) => {
      if (trackSpecular) {
        const rect = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty('--bt-mx', `${event.clientX - rect.left}px`);
        event.currentTarget.style.setProperty('--bt-my', `${event.clientY - rect.top}px`);
      }
      onPointerMove?.(event);
    };
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        onPointerMove={handlePointerMove}
        {...props}
      >
        {loading ? (
          <>
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
            <span className="sr-only">Loading</span>
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

/** Next.js Link styled as a button (premium API kept for convenience). */
export function ButtonLink({
  href,
  variant = 'default',
  size,
  className,
  children,
  ...rest
}: {
  href: string;
  variant?: VariantProps<typeof buttonVariants>['variant'];
  size?: VariantProps<typeof buttonVariants>['size'];
  className?: string;
  children: React.ReactNode;
} & Omit<React.ComponentProps<typeof Link>, 'href' | 'className' | 'children'>) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant, size }), className)} {...rest}>
      {children}
    </Link>
  );
}

export { Button, buttonVariants };
