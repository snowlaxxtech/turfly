export interface IcsOptions {
  venueName?: string | null;
  /** Physical location, e.g. "Green Lane Turf, Anna Nagar, Chennai". */
  location?: string | null;
  /** Public venue or booking URL. */
  url?: string | null;
  description?: string | null;
}

const IST_OFFSET_MINUTES = 330;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Convert a venue-local date/time (Asia/Kolkata) into a UTC ICS stamp. */
function toUtcStamp(dateStr: string, time: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  if (![year, month, day, hours, minutes].every((n) => Number.isFinite(n))) {
    return `${dateStr.replace(/-/g, '')}T${time.replace(':', '')}00Z`;
  }
  const utcMs = Date.UTC(year, month - 1, day, hours, minutes) - IST_OFFSET_MINUTES * 60_000;
  const utc = new Date(utcMs);
  return `${utc.getUTCFullYear()}${pad(utc.getUTCMonth() + 1)}${pad(utc.getUTCDate())}T${pad(utc.getUTCHours())}${pad(utc.getUTCMinutes())}00Z`;
}

function utcStampFromIso(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}00Z`;
}

function escapeIcs(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function buildIcs(lines: string[]): string {
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join('\r\n'))}`;
}

function eventLines(input: {
  uid: string;
  summary: string;
  description: string;
  location: string;
  url: string | null;
  start: string;
  end: string;
}): string[] {
  const now = toUtcStamp(new Date().toISOString().slice(0, 10), new Date().toISOString().slice(11, 16));
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'PRODID:-//BookTurfly//Booking//EN',
    'BEGIN:VEVENT',
    `UID:${escapeIcs(input.uid)}`,
    `DTSTAMP:${now}`,
    `SUMMARY:${escapeIcs(input.summary)}`,
    `DESCRIPTION:${escapeIcs(input.description)}`,
    input.location ? `LOCATION:${escapeIcs(input.location)}` : '',
    input.url ? `URL:${escapeIcs(input.url)}` : '',
    `DTSTART:${input.start}`,
    `DTEND:${input.end}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);
}

export function icsHref(
  publicCode: string,
  dateStr: string,
  startTime: string,
  endTime: string,
  _slug: string,
  courtName: string,
  options: IcsOptions = {}
): string {
  const venue = (options.venueName || '').trim();
  const summary = venue ? `${venue} booking ${publicCode}` : `BookTurfly match ${publicCode}`;
  const descriptionParts = [
    `Booking code ${publicCode}.`,
    courtName ? `Court ${courtName}.` : '',
    options.description || '',
  ].filter(Boolean);
  return buildIcs(
    eventLines({
      uid: `${publicCode}@turfly`,
      summary,
      description: descriptionParts.join(' '),
      location: options.location || '',
      url: options.url || null,
      start: toUtcStamp(dateStr, startTime),
      end: toUtcStamp(dateStr, endTime),
    })
  );
}

/**
 * Build the calendar file directly from stored ISO timestamps. This avoids the
 * classic bug of slicing a UTC string and treating it as venue-local time.
 */
export function icsHrefFromIso(input: {
  code: string;
  startsAt: string;
  endsAt: string;
  courtName?: string | null;
  venueName?: string | null;
  location?: string | null;
  url?: string | null;
}): string {
  const venue = (input.venueName || '').trim();
  const summary = venue ? `${venue} booking ${input.code}` : `BookTurfly match ${input.code}`;
  return buildIcs(
    eventLines({
      uid: `${input.code}@turfly`,
      summary,
      description: [input.venueName ? `Venue ${input.venueName}.` : '', input.courtName ? `Court ${input.courtName}.` : '', `Booking code ${input.code}.`]
        .filter(Boolean)
        .join(' '),
      location: input.location || '',
      url: input.url || null,
      start: utcStampFromIso(input.startsAt),
      end: utcStampFromIso(input.endsAt),
    })
  );
}
