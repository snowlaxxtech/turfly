'use client';

import { toast as sonnerToast, type ExternalToast } from 'sonner';

const defaults: ExternalToast = {
  duration: 4500,
  closeButton: true,
};

function withDefaults(options?: ExternalToast): ExternalToast {
  return { ...defaults, ...options };
}

export const toast = {
  message(message: string, options?: ExternalToast) {
    return sonnerToast(message, withDefaults(options));
  },
  success(message: string, options?: ExternalToast) {
    return sonnerToast.success(message, withDefaults(options));
  },
  error(message: string, options?: ExternalToast) {
    return sonnerToast.error(message, withDefaults(options));
  },
  info(message: string, options?: ExternalToast) {
    return sonnerToast.info(message, withDefaults(options));
  },
  warning(message: string, options?: ExternalToast) {
    return sonnerToast.warning(message, withDefaults(options));
  },
  loading(message: string, options?: ExternalToast) {
    return sonnerToast.loading(message, withDefaults(options));
  },
  dismiss(id?: string | number) {
    return sonnerToast.dismiss(id);
  },
  promise: sonnerToast.promise,
};

export { Toaster } from '@/components/ui/sonner';
