import { ImageResponse } from 'next/og';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { sportName } from '@/lib/domain';
import { calculateSquadSplit } from '@/lib/booking/match-invite';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'BookTurfly Confirmed Match Pass';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,128}$/;

interface PassOgPayload {
  code: string;
  status: string;
  starts_at: string;
  ends_at: string;
  court_name: string | null;
  sport: string | null;
  total_paise: number;
  venue: {
    name: string;
    slug: string;
    locality: string | null;
    city: string | null;
  };
}

function formatIst(iso: string, options: Intl.DateTimeFormatOptions): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...options }).format(date);
}

function formatRupees(rupees: number): string {
  return `Rs ${Math.max(0, Math.round(rupees)).toLocaleString('en-IN')}`;
}

export default async function MatchPassOpenGraphImage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;

  let pass: PassOgPayload | null = null;
  if (TOKEN_PATTERN.test(bookingId)) {
    try {
      const supabase = await supabaseServerReadClient();
      const { data, error } = await supabase.rpc('public_booking_pass', {
        p_lookup_token: bookingId,
      });
      if (!error && data && typeof data === 'object' && 'code' in data && 'venue' in data) {
        pass = data as unknown as PassOgPayload;
      }
    } catch {
      pass = null;
    }
  }

  const venueName = pass?.venue?.name || 'BookTurfly Stadium Arena';
  const area = [pass?.venue?.locality, pass?.venue?.city].filter(Boolean).join(', ') || 'Direct Turf Booking';
  const subdomain = pass?.venue?.slug ? `${pass.venue.slug}.bookturfly.in` : 'bookturfly.in';
  const code = pass?.code || 'MATCH PASS';
  const dateLabel = pass
    ? formatIst(pass.starts_at, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
    : 'Live Matchday';
  const timeLabel = pass
    ? `${formatIst(pass.starts_at, { hour: '2-digit', minute: '2-digit', hour12: true })} - ${formatIst(pass.ends_at, { hour: '2-digit', minute: '2-digit', hour12: true })}`
    : 'Confirmed Slot';
  const courtLabel = [pass?.court_name || 'Main Pitch', pass?.sport ? sportName(pass.sport) : null]
    .filter(Boolean)
    .join(' · ');
  const totalRupees = pass ? Math.round((Number(pass.total_paise) || 0) / 100) : 0;
  const split10 = calculateSquadSplit(totalRupees, 10);
  const statusBadge =
    pass?.status === 'checked_in'
      ? 'CHECKED IN · MATCH PASS'
      : pass?.status === 'held' || pass?.status === 'pending_payment'
        ? 'SLOT HELD · MATCH PASS'
        : 'CONFIRMED MATCH PASS';
  const titleSize = venueName.length > 30 ? 48 : venueName.length > 22 ? 56 : 64;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #04130D 0%, #08291D 52%, #04120C 100%)',
          padding: '40px',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          position: 'relative',
        }}
      >
        {/* Floodlight ambient glow */}
        <div
          style={{
            position: 'absolute',
            top: '-120px',
            right: '-60px',
            width: '520px',
            height: '520px',
            borderRadius: '999px',
            background: 'radial-gradient(circle, rgba(200,241,105,0.22) 0%, rgba(16,185,129,0.06) 50%, transparent 72%)',
            display: 'flex',
          }}
        />

        {/* Stadium Ticket Container */}
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background: 'linear-gradient(180deg, rgba(13,38,28,0.96) 0%, rgba(7,22,16,0.98) 100%)',
            border: '2px solid rgba(200,241,105,0.34)',
            borderRadius: '28px',
            padding: '44px 52px',
            color: '#F7F5F0',
            position: 'relative',
            boxShadow: '0 30px 80px rgba(0,0,0,0.45)',
          }}
        >
          {/* Perforation side cutouts */}
          <div
            style={{
              position: 'absolute',
              left: '-18px',
              bottom: '132px',
              width: '36px',
              height: '36px',
              borderRadius: '999px',
              background: '#051A12',
              border: '2px solid rgba(200,241,105,0.34)',
              display: 'flex',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: '-18px',
              bottom: '132px',
              width: '36px',
              height: '36px',
              borderRadius: '999px',
              background: '#051A12',
              border: '2px solid rgba(200,241,105,0.34)',
              display: 'flex',
            }}
          />

          {/* Top Row: Confirmed Badge + Code */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                background: '#C8F169',
                color: '#041A12',
                padding: '10px 22px',
                borderRadius: '999px',
                fontSize: '18px',
                fontWeight: 900,
                letterSpacing: '0.12em',
              }}
            >
              <span>{statusBadge}</span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  padding: '10px 20px',
                  borderRadius: '14px',
                  border: '1px solid rgba(255,255,255,0.22)',
                  background: 'rgba(255,255,255,0.06)',
                  fontSize: '20px',
                  fontWeight: 800,
                  letterSpacing: '0.18em',
                  color: '#C8F169',
                }}
              >
                {code}
              </div>
            </div>
          </div>

          {/* Middle Section: Turf Name + Match Telemetry */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div
                style={{
                  fontSize: `${titleSize}px`,
                  fontWeight: 900,
                  lineHeight: 1.04,
                  letterSpacing: '-0.03em',
                  color: '#FFFFFF',
                }}
              >
                {venueName}
              </div>
              <div
                style={{
                  fontSize: '22px',
                  fontWeight: 600,
                  color: '#B8D4C6',
                }}
              >
                {area}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                gap: '18px',
                marginTop: '6px',
              }}
            >
              {[
                ['DATE', dateLabel],
                ['TIME (IST)', timeLabel],
                ['ARENA', courtLabel],
              ].map(([label, value]) => (
                <div
                  key={label}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: '16px',
                    padding: '16px 20px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '13px',
                      fontWeight: 800,
                      letterSpacing: '0.16em',
                      color: '#C8F169',
                    }}
                  >
                    {label}
                  </span>
                  <span
                    style={{
                      fontSize: '21px',
                      fontWeight: 700,
                      color: '#FFFFFF',
                    }}
                  >
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Perforated Footer Stub */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: '2px dashed rgba(255,255,255,0.22)',
              paddingTop: '24px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span
                style={{
                  fontSize: '13px',
                  fontWeight: 800,
                  letterSpacing: '0.14em',
                  color: '#8CB4A0',
                }}
              >
                LIVE VENUE SUBDOMAIN
              </span>
              <span
                style={{
                  fontSize: '24px',
                  fontWeight: 800,
                  color: '#FFFFFF',
                }}
              >
                {subdomain}
              </span>
            </div>

            {totalRupees > 0 ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  background: 'rgba(200,241,105,0.14)',
                  border: '1px solid rgba(200,241,105,0.42)',
                  borderRadius: '16px',
                  padding: '12px 22px',
                }}
              >
                <span style={{ fontSize: '20px', fontWeight: 800, color: '#FFFFFF' }}>
                  {formatRupees(totalRupees)}
                </span>
                <span style={{ fontSize: '18px', fontWeight: 700, color: '#C8F169' }}>
                  {formatRupees(split10)} / player (10p)
                </span>
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  fontSize: '20px',
                  fontWeight: 800,
                  color: '#C8F169',
                }}
              >
                BookTurfly · 0% Commission
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
