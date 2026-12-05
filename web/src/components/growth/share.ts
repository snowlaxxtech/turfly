/**
 * Share-message helpers for the booking confirmation screen.
 *
 * Rules:
 * - wa.me is used without a phone number. The player chooses recipients in
 *   WhatsApp, so this module never handles a customer or venue phone number.
 * - Only the opaque public booking reference and public venue URL are shared.
 *   Never pass a lookup token, customer name, email or phone into these
 *   helpers.
 *
 * These functions are intentionally not wired into BookingWidget yet.
 */

export interface BookingShareDetails {
  venueName: string;
  /** Absolute public venue URL, e.g. https://turf.example or /t/slug. */
  venueUrl: string;
  /** Opaque public booking code (not the private lookup token). */
  bookingReference: string;
  /** Optional human-readable slot label, e.g. "Sat, 8 Nov · 8:00-9:00 pm". */
  whenLabel?: string;
}

function cleanText(value: string | null | undefined, maxLength: number): string {
  return (value || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function cleanReference(value: string | null | undefined): string {
  const cleaned = (value || '')
    .replace(/[^A-Za-z0-9-]/g, '')
    .slice(0, 40);
  // Public booking codes include letters (for example TRF-123456). Requiring
  // at least one letter prevents an accidentally supplied 10-digit phone
  // number from being shared as if it were a booking reference.
  if (!cleaned || !/[A-Za-z]/.test(cleaned)) return '';
  return cleaned;
}

function cleanHttpUrl(value: string | null | undefined): string {
  const raw = cleanText(value, 2048);
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function shareHeader(details: BookingShareDetails): {
  venueName: string;
  venueUrl: string;
  reference: string;
  whenLabel: string;
} {
  return {
    venueName: cleanText(details.venueName, 120) || 'this venue',
    venueUrl: cleanHttpUrl(details.venueUrl),
    reference: cleanReference(details.bookingReference),
    whenLabel: cleanText(details.whenLabel, 100),
  };
}

/** "We're booked" message with only the public venue link + opaque reference. */
export function buildBookingShareMessage(details: BookingShareDetails): string {
  const { venueName, venueUrl, reference, whenLabel } = shareHeader(details);
  const lines = [`We're booked at ${venueName}!`];
  if (whenLabel) lines.push(whenLabel);
  if (reference) lines.push(`Booking ref: ${reference}`);
  if (venueUrl) lines.push(`Venue details: ${venueUrl}`);
  lines.push('See you on the turf.');
  return lines.join('\n');
}

/**
 * Nudge for a repeat game. It deliberately says "check live slots" instead of
 * promising that last week's slot is still free.
 */
export function buildNextWeekBookingMessage(details: BookingShareDetails): string {
  const { venueName, venueUrl, reference } = shareHeader(details);
  const lines = [`Same game next week?`, `Check live slots at ${venueName}.`];
  if (reference) lines.push(`Last booking ref: ${reference}`);
  if (venueUrl) lines.push(venueUrl);
  return lines.join('\n');
}

/** wa.me without a phone target: the user picks contacts inside WhatsApp. */
export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message.slice(0, 4000))}`;
}

export function buildBookingShareUrl(details: BookingShareDetails): string {
  return buildWhatsAppShareUrl(buildBookingShareMessage(details));
}

export function buildNextWeekBookingShareUrl(details: BookingShareDetails): string {
  return buildWhatsAppShareUrl(buildNextWeekBookingMessage(details));
}
