export type OnboardingGroup = Record<string, any>;

export type OnboardingData = {
  business: OnboardingGroup;
  venue: OnboardingGroup;
  slug: string;
  sports: string[];
  courts: OnboardingGroup[];
  hours: OnboardingGroup[];
  pricing: OnboardingGroup;
  assets: OnboardingGroup;
  branding: OnboardingGroup;
  policies: OnboardingGroup;
  declarations: OnboardingGroup;
};

export interface OnboardingVenueSummary {
  id: string;
  name: string;
  slug: string;
  status: string;
  lat?: number | string | null;
  lng?: number | string | null;
  google_maps_url?: string | null;
  google_business_url?: string | null;
  google_business_status?: string | null;
  payment_policy?: string | null;
  advance_percent?: number | null;
  cover_image?: string | null;
  logo_url?: string | null;
  gallery_images?: string[] | null;
  amenities?: OnboardingGroup[] | null;
}

export interface OnboardingPhoneStatus {
  verified: boolean;
  phone: string | null;
}

export interface OnboardingSlugState {
  checking: boolean;
  available: boolean | null;
  suggestions: string[];
  error: string;
}

export interface OnboardingWizardInitial {
  step: number;
  payload: any;
  venue: OnboardingVenueSummary | null;
  business: any;
  phone: OnboardingPhoneStatus;
  email: string;
  /** True when Supabase Auth reports a confirmed login email. */
  emailVerified?: boolean;
  rootDomain: string;
  submitted: boolean;
  onlinePaymentsEnabled?: boolean;
  paymentAccountStatus?: string | null;
  razorpayConnection?: {
    status: 'active' | 'revoked' | 'expired' | 'disconnected';
    razorpayAccountId: string | null;
    updatedAt?: string | null;
  };
  razorpayOAuthConfigured?: boolean;
  razorpayAggregatorAccount?: {
    status: 'not_started' | 'created' | 'under_review' | 'needs_clarification' | 'activated' | 'suspended';
    razorpayAccountId: string | null;
    razorpayProductId: string | null;
    legalBusinessName: string | null;
    beneficiaryName: string | null;
    bankAccountLast4: string | null;
    bankIfsc: string | null;
    requirements: Array<{ field: string; reason: string }>;
    onboardingUrl: string | null;
    updatedAt: string | null;
  };
  razorpayAggregatorConfigured?: boolean;
  reviewUrl?: string | null;
}

export interface OnboardingWizardProps {
  initial: OnboardingWizardInitial;
}
