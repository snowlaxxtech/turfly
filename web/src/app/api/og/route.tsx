import { ImageResponse } from 'next/og';

export const runtime = 'edge';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const turf = (searchParams.get('turf') || '').trim().slice(0, 60);
  const title = (searchParams.get('title') || (turf ? turf : 'Your Turf Booking Website')).trim().slice(0, 80);
  const subtitle = (
    searchParams.get('subtitle') ||
    'Direct UPI Slot Booking · Zero Caretaker Cash Leakage · Instant WhatsApp Alerts'
  )
    .trim()
    .slice(0, 130);

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          background: 'linear-gradient(135deg, #071912 0%, #0D2E20 55%, #0F172A 100%)',
          color: '#F8FAFC',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              background: 'rgba(16, 185, 129, 0.16)',
              border: '1px solid rgba(52, 211, 153, 0.4)',
              borderRadius: '999px',
              padding: '10px 22px',
              fontSize: '20px',
              fontWeight: 700,
              color: '#6EE7B7',
              letterSpacing: '0.06em',
            }}
          >
            0% COMMISSION · POWERED BY BOOKTURFLY
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: '#94A3B8' }}>bookturfly.in</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div
            style={{
              fontSize: '64px',
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
              color: '#FFFFFF',
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: '28px',
              lineHeight: 1.35,
              color: '#CBD5E1',
              maxWidth: '960px',
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.16)',
            paddingTop: '24px',
            fontSize: '22px',
            color: '#A7F3D0',
            fontWeight: 600,
          }}
        >
          <span>5-Minute UPI Holds · Direct Bank Settlement</span>
          <span>0% Commission · Custom Plans</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
