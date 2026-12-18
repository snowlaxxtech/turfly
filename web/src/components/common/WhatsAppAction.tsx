'use client';

import * as React from 'react';
import { trackVercelEvent } from '@/lib/analytics/vercel';

export interface WhatsAppActionButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  href: string;
  event?: string;
  location?: string;
  onAfterClick?: () => void;
}

export function WhatsAppActionButton({
  href,
  event = 'whatsapp_cta_clicked',
  location,
  onAfterClick,
  children,
  type = 'button',
  ...props
}: WhatsAppActionButtonProps) {
  const handleClick = () => {
    if (event) {
      trackVercelEvent(event, location ? { location } : undefined);
    }
    window.open(href, '_blank', 'noopener,noreferrer');
    onAfterClick?.();
  };

  return (
    <button type={type} onClick={handleClick} {...props}>
      {children}
    </button>
  );
}
