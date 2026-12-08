/**
 * Capacitor native mobile wrapper configuration scaffold for BookTurfly Owner & Caretaker App.
 *
 * Enables packaging the mobile-first `/owner` console as a native Android APK / iOS IPA
 * for instant FCM push notifications on new bookings, native camera QR check-in, and
 * offline shift handover draft resilience.
 *
 * Credentials & store publishing (Google Play Console / Apple Developer / Firebase FCM)
 * are configured externally before native builds (`npx cap sync`).
 */
export interface CapacitorAppConfig {
  appId: string;
  appName: string;
  webDir: string;
  server: {
    url: string;
    cleartext: boolean;
    allowNavigation: string[];
  };
  android: {
    allowMixedContent: boolean;
    backgroundColor: string;
  };
  ios: {
    contentInset: 'automatic' | 'always' | 'never';
    backgroundColor: string;
  };
}

const config: CapacitorAppConfig = {
  appId: 'in.bookturfly.owner',
  appName: 'BookTurfly Owner',
  webDir: 'public',
  server: {
    url: process.env.NEXT_PUBLIC_APP_URL || 'https://bookturfly.in/owner',
    cleartext: false,
    allowNavigation: ['bookturfly.in', '*.bookturfly.in', 'checkout.razorpay.com'],
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0B3D2E',
  },
  ios: {
    contentInset: 'automatic',
    backgroundColor: '#0B3D2E',
  },
};

export default config;
