/**
 * Structured viral WhatsApp Match Invite builder.
 *
 * Privacy rules:
 * - Uses `https://wa.me/?text=...` without any target phone number (captain picks group/contacts).
 * - Never includes player phone numbers, email addresses, or private personal info.
 * - Computes automatic 10-player (5v5) and 12-player (6v6) splits plus a numbered 1-10 squad RSVP list.
 */

export interface MatchInviteInput {
  venueName: string;
  formattedDate: string;
  slotTime: string;
  courtName?: string | null;
  sportLabel?: string | null;
  statusLabel?: string | null;
  bookingCode?: string | null;
  googleMapsUrl?: string | null;
  totalPriceRupees: number;
  selectedPlayerCount?: number;
  captainUpi?: string | null;
  passUrl?: string | null;
  venueUrl: string;
  includeSquadRsvpList?: boolean;
  confirmedPlayers?: string[];
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
  numberingSystem: 'latn',
});

function formatInr(rupees: number): string {
  const safe = Math.max(0, Math.round(Number(rupees) || 0));
  return `\u20b9${inrFormatter.format(safe)}`;
}

function cleanLine(value: string | null | undefined, maxLen = 140): string {
  return (value || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanUrl(value: string | null | undefined): string {
  const raw = cleanLine(value, 2048);
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function calculateSquadSplit(totalPriceRupees: number, players: number): number {
  const safeTotal = Math.max(0, Math.round(Number(totalPriceRupees) || 0));
  const safePlayers = Math.max(1, Math.round(Number(players) || 1));
  return safeTotal > 0 ? Math.ceil(safeTotal / safePlayers) : 0;
}

export function buildMatchInviteMessage(input: MatchInviteInput): string {
  const venue = (cleanLine(input.venueName, 100) || 'BookTurfly Venue').toUpperCase();
  const dateText = cleanLine(input.formattedDate, 80) || 'Match Day';
  const timeText = cleanLine(input.slotTime, 80) || 'Scheduled Slot';
  const court = cleanLine(input.courtName, 60) || 'Main Pitch';
  const sport = cleanLine(input.sportLabel, 40);
  const arenaLine = sport ? `${court} (${sport})` : court;
  const status = cleanLine(input.statusLabel, 40) || 'Slot Confirmed';
  const mapsUrl = cleanUrl(input.googleMapsUrl);
  const liveLink = cleanUrl(input.passUrl) || cleanUrl(input.venueUrl);
  const total = Math.max(0, Math.round(Number(input.totalPriceRupees) || 0));
  const split10 = calculateSquadSplit(total, 10);
  const split12 = calculateSquadSplit(total, 12);
  const customPlayers =
    input.selectedPlayerCount &&
    input.selectedPlayerCount >= 2 &&
    input.selectedPlayerCount !== 10 &&
    input.selectedPlayerCount !== 12
      ? Math.min(24, Math.round(input.selectedPlayerCount))
      : null;
  const upi = cleanLine(input.captainUpi, 80);

  const lines: string[] = [
    `\u26bd *MATCH LOCKED - ${venue}* \ud83c\udfdf\ufe0f`,
    '\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501',
    `\ud83d\udcc5 *Date:* ${dateText}`,
    `\u23f0 *Time:* ${timeText}`,
    `\ud83e\udd45 *Arena:* ${arenaLine}`,
    `\u2705 *Status:* ${status}`,
  ];

  if (mapsUrl) {
    lines.push(`\ud83d\udccd *Turf Location (Google Maps):* ${mapsUrl}`);
  }

  if (total > 0) {
    lines.push(`\ud83d\udcb0 *Split Cost:* ${formatInr(total)} total`);
    lines.push(`\ud83d\udc65 *10 Players:* ${formatInr(split10)} / player`);
    lines.push(`\ud83d\udc65 *12 Players:* ${formatInr(split12)} / player`);
    if (customPlayers) {
      lines.push(
        `\ud83d\udc65 *${customPlayers} Players:* ${formatInr(calculateSquadSplit(total, customPlayers))} / player`,
      );
    }
  }

  if (upi && upi.includes('@')) {
    const targetSplit = customPlayers ? calculateSquadSplit(total, customPlayers) : split10;
    lines.push(
      `\ud83d\udcf2 *Pay Captain UPI:* ${upi}${targetSplit > 0 ? ` (${formatInr(targetSplit)})` : ''}`,
    );
  }

  if (liveLink) {
    lines.push(`\ud83c\udf9f\ufe0f *View Live Match Pass & Directions:* ${liveLink}`);
  }

  if (input.includeSquadRsvpList !== false) {
    const confirmed = (input.confirmedPlayers || [])
      .map((entry) => cleanLine(entry, 40))
      .filter(Boolean)
      .slice(0, 24);
    const totalSlots = Math.max(10, Math.min(24, customPlayers || 10, confirmed.length + 2));
    lines.push('');
    lines.push('\ud83d\udccb *Squad RSVP (copy & add your name):*');
    if (confirmed.length > 0) {
      confirmed.forEach((player, idx) => {
        lines.push(`${idx + 1}. ${player} \u2705`);
      });
      for (let i = confirmed.length + 1; i <= totalSlots; i += 1) {
        lines.push(`${i}.`);
      }
    } else {
      lines.push('1. Captain \u2705');
      for (let i = 2; i <= 10; i += 1) {
        lines.push(`${i}.`);
      }
    }
  }

  return lines.join('\n');
}

export function buildMatchInviteWhatsAppUrl(input: MatchInviteInput): string {
  const message = buildMatchInviteMessage(input);
  return `https://wa.me/?text=${encodeURIComponent(message.slice(0, 4000))}`;
}
