import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'BookTurfly - 0% Commission Direct Turf Booking Website';

export default function BookTurflyOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: '#F7F5F0',
          color: '#151817',
          padding: '32px',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            background: '#FFFFFF',
            border: '2px solid #E4DFD5',
            borderRadius: '28px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: '16px',
              height: '100%',
              background: '#14533C',
              display: 'flex',
              flexShrink: 0,
            }}
          />
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: '50px 56px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  background: '#EEF4F0',
                  border: '1px solid #CFE0D6',
                  color: '#14533C',
                  padding: '10px 22px',
                  borderRadius: '999px',
                  fontSize: '19px',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                }}
              >
                <div
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '999px',
                    background: '#22C55E',
                    display: 'flex',
                  }}
                />
                <span>0% Booking Commission</span>
              </div>
              <div
                style={{
                  fontSize: '22px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#14533C',
                }}
              >
                BOOKTURFLY
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div
                style={{
                  fontSize: '64px',
                  lineHeight: 1.06,
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  color: '#151817',
                  maxWidth: '940px',
                }}
              >
                Your own turf booking website. Live in 48 hours.
              </div>
              <div
                style={{
                  marginTop: '22px',
                  fontSize: '26px',
                  lineHeight: 1.4,
                  color: '#525C57',
                  fontWeight: 500,
                }}
              >
                10-minute UPI slot holds, direct bank settlement, and zero double bookings for Indian sports venues.
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: '2px solid #EFEBE2',
                paddingTop: '24px',
                fontSize: '22px',
              }}
            >
              <span style={{ color: '#525C57', fontWeight: 600 }}>
                Box Cricket • Football • Badminton • Pickleball
              </span>
              <span
                style={{
                  background: '#14533C',
                  color: '#FFFFFF',
                  padding: '10px 22px',
                  borderRadius: '999px',
                  fontWeight: 700,
                }}
              >
                bookturfly.in
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    size
  );
}
