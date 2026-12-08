export interface UpiAppLink {
  id: 'gpay' | 'phonepe' | 'paytm' | 'any';
  label: string;
  href: string;
}

export function isUpiUri(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.toLowerCase().startsWith('upi://');
}

export function isHttpUrl(value: string | null | undefined): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildUpiAppLinks(uri: string): UpiAppLink[] {
  let query = '';
  try {
    const parsed = new URL(uri);
    query = parsed.search.startsWith('?') ? parsed.search.slice(1) : parsed.search;
  } catch {
    return [];
  }
  if (!query) return [];
  return [
    { id: 'gpay', label: 'Google Pay', href: `tez://upi/pay?${query}` },
    { id: 'phonepe', label: 'PhonePe', href: `phonepe://pay?${query}` },
    { id: 'paytm', label: 'Paytm', href: `paytmmp://pay?${query}` },
    { id: 'any', label: 'Other UPI app', href: `upi://pay?${query}` },
  ];
}

function loadScript(id: string, src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id) as HTMLScriptElement | null;
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.id = id;
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('checkout_script_failed'));
    document.body.appendChild(script);
  });
}

interface RazorpayInstance {
  open: () => void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayInstance;
}

export async function openRazorpayCheckout(input: {
  keyId: string;
  amountPaise: number;
  currency: string;
  name: string;
  description: string;
  orderId: string;
  prefill: { name?: string; email?: string; contact?: string };
  allowHighMdrCards?: boolean;
  onSuccess: () => void;
  onDismiss: () => void;
}): Promise<void> {
  await loadScript('razorpay-checkout-js', 'https://checkout.razorpay.com/v1/checkout.js');
  const constructor = (window as Window & { Razorpay?: RazorpayConstructor }).Razorpay;
  if (!constructor) throw new Error('checkout_unavailable');
  // Prioritize bank-account UPI (T+1) and suppress high-MDR RuPay Credit on UPI
  // (2.15% + GST) & corporate/international cards unless explicitly opted in.
  const config = input.allowHighMdrCards
    ? undefined
    : {
        display: {
          blocks: {
            upi: {
              name: 'Pay via UPI (Recommended)',
              instruments: [{ method: 'upi', flows: ['intent', 'qr', 'collect'] }],
            },
          },
          sequence: ['block.upi', 'block.other'],
          preferences: { show_default_blocks: true },
          hide: [
            { method: 'card', types: ['corporate'] },
            { method: 'card', international: true },
            { method: 'upi', types: ['credit_card'] },
          ],
        },
      };
  const instance = new constructor({
    key: input.keyId,
    amount: input.amountPaise,
    currency: input.currency,
    name: input.name,
    description: input.description,
    order_id: input.orderId,
    prefill: input.prefill,
    ...(config ? { config } : {}),
    theme: { color: '#0B3D2E' },
    handler: input.onSuccess,
    modal: { ondismiss: input.onDismiss },
  });
  instance.open();
}

interface CashfreeInstance {
  checkout: (options: { paymentSessionId: string; redirectTarget?: string }) => Promise<void>;
}

export async function openCashfreeCheckout(
  mode: 'sandbox' | 'production',
  paymentSessionId: string
): Promise<boolean> {
  const cashfreeWindow = window as Window & {
    Cashfree?: (options: { mode: string }) => CashfreeInstance;
  };
  if (!cashfreeWindow.Cashfree) {
    try {
      await loadScript('cashfree-checkout-js', 'https://sdk.cashfree.com/js/v3/cashfree.js');
    } catch {
      return false;
    }
  }
  const factory = cashfreeWindow.Cashfree;
  if (!factory) return false;
  const cashfree = factory({ mode });
  await cashfree.checkout({ paymentSessionId, redirectTarget: '_self' });
  return true;
}
