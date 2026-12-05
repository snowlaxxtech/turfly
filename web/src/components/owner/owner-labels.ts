import type { Dictionary } from '@/i18n';

export const NEEDS_NATIVE_REVIEW_NOTE = 'Hindi and Marathi labels need native review.';

const LABEL_KEYS: Record<string, (dictionary: Dictionary) => string> = {
  Continue: (d) => d.common.continue,
  Back: (d) => d.common.back,
  Cancel: (d) => d.common.cancel,
  Save: (d) => d.common.save,
  Close: (d) => d.common.close,
  Loading: (d) => d.common.loading,
  'Try again': (d) => d.common.tryAgain,
  'Book now': (d) => d.common.bookNow,
  'Pay at venue': (d) => d.common.payAtVenue,
  Today: (d) => d.common.today,
  Tomorrow: (d) => d.common.tomorrow,
  'Sign in': (d) => d.auth.signIn,
  'Sign out': (d) => d.auth.signOut,
  Email: (d) => d.auth.email,
  Password: (d) => d.auth.password,
  'Mobile number': (d) => d.auth.mobile,
  Venue: (d) => d.owner.venue,
  Courts: (d) => d.owner.courts,
  Hours: (d) => d.owner.hours,
  Publish: (d) => d.owner.publish,
  'Save draft': (d) => d.owner.saveDraft,
  'Submit for review': (d) => d.owner.submitReview,
  Website: (d) => d.owner.website,
  Notifications: (d) => d.owner.notifications,
  'Review requests': (d) => d.owner.reviewRequests,
};

export function translateOwnerLabel(label: string, dictionary: Dictionary): string {
  const translate = LABEL_KEYS[label];
  return translate ? translate(dictionary) : label;
}
