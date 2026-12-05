import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'BookTurfly: book verified sports turfs across India';

export default function BookTurflyOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px',
          background: 'linear-gradient(135deg, #002619 0%, #04301f 58%, #0b3f2a 100%)',
          color: '#f6f4ef',
          fontFamily: 'Arial, sans-serif',
        }}
      >
        <div style={{ fontSize: 30, letterSpacing: 6, textTransform: 'uppercase', color: '#c2fc06', fontWeight: 800 }}>
          BookTurfly
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 72, lineHeight: 1.04, fontWeight: 800, maxWidth: 960 }}>
            Book verified sports turfs across India.
          </div>
          <div style={{ marginTop: 26, fontSize: 30, color: '#c9d8cf' }}>
            Live availability. Honest prices. Zero double bookings.
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 24, color: '#9fb4a7' }}>
          <span>Football, cricket, badminton, tennis and more</span>
          <span style={{ color: '#c2fc06', fontWeight: 800 }}>bookturfly.in</span>
        </div>
      </div>
    ),
    size
  );
}
