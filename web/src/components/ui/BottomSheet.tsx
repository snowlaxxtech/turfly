'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';

export interface BottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: BottomSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn(
          'max-h-[88dvh] overflow-y-auto rounded-t-[1.75rem] border-x-0 border-b-0 pb-[max(1rem,env(safe-area-inset-bottom))]',
          className
        )}
      >
        <div className="mx-auto mb-1 mt-1 h-1 w-10 rounded-full bg-border" aria-hidden />
        <SheetHeader className="pb-2 pt-3">
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <div className="px-5">{children}</div>
        {footer ? <SheetFooter className="pt-4">{footer}</SheetFooter> : null}
      </SheetContent>
    </Sheet>
  );
}
