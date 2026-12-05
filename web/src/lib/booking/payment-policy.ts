export type VenuePaymentPolicy = 'pay_at_venue' | 'full_online' | 'advance_online';

export type BookingPaymentMethod = 'pay_at_venue' | 'upi' | 'card' | 'netbanking' | 'wallet';

const BOOKING_METHODS: BookingPaymentMethod[] = ['upi', 'card', 'netbanking', 'wallet'];

export interface AllowedPaymentMethods {
  methods: BookingPaymentMethod[];
  online_method: BookingPaymentMethod | null;
  online_enabled: boolean;
  pay_at_venue_enabled: boolean;
  advance_collection_supported: boolean;
  advance_gap: boolean;
}

export function normalizeVenuePaymentPolicy(value: unknown): VenuePaymentPolicy {
  return value === 'full_online' || value === 'advance_online' ? value : 'pay_at_venue';
}

export function allowedPaymentMethods(input: {
  policy: VenuePaymentPolicy;
  providerConfigured: boolean;
  providerMethods: string[];
  advanceSupported?: boolean;
}): AllowedPaymentMethods {
  const providerOnline = input.providerConfigured
    ? input.providerMethods.filter((method): method is BookingPaymentMethod =>
        BOOKING_METHODS.includes(method as BookingPaymentMethod)
      )
    : [];

  const onlineAvailable = providerOnline.length > 0;
  const onlineMethod = providerOnline.includes('upi') ? 'upi' : providerOnline[0] ?? null;

  if (onlineAvailable && input.policy === 'advance_online' && input.advanceSupported === true) {
    return {
      methods: providerOnline,
      online_method: onlineMethod,
      online_enabled: true,
      pay_at_venue_enabled: false,
      advance_collection_supported: true,
      advance_gap: false,
    };
  }

  if (onlineAvailable && input.policy === 'full_online') {
    return {
      methods: providerOnline,
      online_method: onlineMethod,
      online_enabled: true,
      pay_at_venue_enabled: false,
      advance_collection_supported: false,
      advance_gap: false,
    };
  }

  return {
    methods: ['pay_at_venue'],
    online_method: null,
    online_enabled: false,
    pay_at_venue_enabled: true,
    advance_collection_supported: false,
    advance_gap: input.policy === 'advance_online',
  };
}

export function isAllowedPaymentMethod(
  method: string,
  allowed: AllowedPaymentMethods
): method is BookingPaymentMethod {
  return allowed.methods.includes(method as BookingPaymentMethod);
}
