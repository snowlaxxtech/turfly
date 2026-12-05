import { ImageResponse } from 'next/og';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { sportName } from '@/lib/domain';
import {
  createDefaultSiteConfig,
  resolveSiteConfigFromBranding,
  resolveSiteTheme,
} from '@/lib/venue-site';
import { isSafePublicImageUrl } from '@/lib/url-safety';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'BookTurfly live turf booking preview';

function isSatoriFriendlyImageUrl(url: string | null | undefined): url is string {
  if (!url || !isSafePublicImageUrl(url)) return false;
  const cleanPath = url.split(/[?#]/, 1)[0].toLowerCase();
  // Satori ImageResponse supports PNG, JPEG, GIF, and SVG; skip AVIF/WebP URLs to avoid runtime failures.
  if (cleanPath.endsWith('.avif') || cleanPath.endsWith('.webp')) return false;
  return true;
}

export default async function VenueOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const program = await getPublicVenueBySlug(slug).catch(() => null);
  const venue = program?.venue;
  const config = program
    ? resolveSiteConfigFromBranding(program.branding, {
        about: program.venue.about,
        seoTitle: program.venue.seo_title,
        seoDescription: program.venue.seo_description,
      })
    : createDefaultSiteConfig('fresh-pitch');
  const theme = resolveSiteTheme(config);

  const hero = isSatoriFriendlyImageUrl(config.media.heroImageUrl)
    ? config.media.heroImageUrl
    : null;
  const sportsList = (venue?.sports || [])
    .slice(0, 4)
    .map((sport) => sportName(sport))
    .filter(Boolean);
  const area = [venue?.locality, venue?.city].filter(Boolean).join(', ');
  const name = venue?.name || 'Book your next game';
  const titleSize = name.length > 36 ? 48 : name.length > 24 ? 58 : 68;
  const price = Number(venue?.starting_price_paise || 0);
  const displayHost = venue?.slug ? `${venue.slug}.bookturfly.in` : 'bookturfly.in';

  const useDarkBackdrop = Boolean(hero);
  const background = useDarkBackdrop ? '#0D261C' : '#F7F5F0';
  const foreground = useDarkBackdrop ? '#FFFFFF' : '#151817';
  const muted = useDarkBackdrop ? '#D7E4DC' : '#525C57';
  const accentBg = useDarkBackdrop ? '#FFFFFF' : '#14533C';
  const accentFg = useDarkBackdrop ? '#14533C' : '#FFFFFF';
  const pillBorder = useDarkBackdrop ? 'rgba(255,255,255,0.34)' : '#CFE0D6';
  const pillBg = useDarkBackdrop ? 'rgba(20,83,60,0.68)' : '#EEF4F0';
  const pillText = useDarkBackdrop ? '#FFFFFF' : '#14533C';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background,
          color: foreground,
          padding: '54px 64px',
          position: 'relative',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        }}
      >
        {hero ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={hero}
            alt=""
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: 0.48,
            }}
          />
        ) : (
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: '18px',
              background: '#14533C',
              display: 'flex',
            }}
          />
        )}

        {hero ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              background:
                'linear-gradient(180deg, rgba(10,32,23,0.45) 0%, rgba(10,32,23,0.94) 100%)',
            }}
          />
        ) : null}

        {/* Top Bar: Live Booking Badge + Brand */}
        <div
          style={{
            position: 'relative',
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
              gap: '12px',
              background: pillBg,
              border: `2px solid ${pillBorder}`,
              color: pillText,
              padding: '10px 22px',
              borderRadius: '999px',
              fontSize: '20px',
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '999px',
                background: '#22C55E',
                display: 'flex',
              }}
            />
            <span>Live Booking</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '22px',
              fontWeight: 800,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: useDarkBackdrop ? '#DDF0E4' : '#14533C',
            }}
          >
            <span>BOOKTURFLY</span>
          </div>
        </div>

        {/* Middle: Location, Venue Name & Sports */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              fontSize: '24px',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: useDarkBackdrop ? '#A7E8C3' : '#14533C',
              fontWeight: 700,
            }}
          >
            {area || 'Direct Turf Booking in India'}
          </div>
          <div
            style={{
              marginTop: '14px',
              fontSize: titleSize,
              lineHeight: 1.06,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              maxWidth: '1020px',
              color: foreground,
            }}
          >
            {name}
          </div>
          <div
            style={{
              marginTop: '22px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            {sportsList.length > 0 ? (
              sportsList.map((sport) => (
                <div
                  key={sport}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    border: `2px solid ${pillBorder}`,
                    background: useDarkBackdrop ? 'rgba(255,255,255,0.12)' : '#FFFFFF',
                    color: foreground,
                    padding: '8px 18px',
                    borderRadius: '999px',
                    fontSize: '22px',
                    fontWeight: 700,
                  }}
                >
                  {sport}
                </div>
              ))
            ) : (
              <div style={{ fontSize: '24px', color: muted, fontWeight: 600 }}>
                Live court slots, instant confirmation &amp; direct UPI
              </div>
            )}
          </div>
        </div>

        {/* Bottom CTA Strip */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: useDarkBackdrop
              ? '2px solid rgba(255,255,255,0.18)'
              : '2px solid #E4DFD5',
            paddingTop: '24px',
            width: '100%',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: accentBg,
                color: accentFg,
                padding: '14px 26px',
                borderRadius: '14px',
                fontWeight: 800,
                fontSize: '24px',
              }}
            >
              {price > 0
                ? `From Rs ${Math.round(price / 100)}/hr - Book Slot`
                : 'Check Live Slots'}
            </div>
            <div
              style={{
                fontSize: '20px',
                color: muted,
                fontWeight: 600,
              }}
            >
              {theme.accent ? 'Instant confirmation • 0% fee' : 'Instant confirmation'}
            </div>
          </div>

          <div
            style={{
              fontSize: '21px',
              fontWeight: 700,
              color: useDarkBackdrop ? '#DDF0E4' : '#14533C',
            }}
          >
            {displayHost}
          </div>
        </div>
      </div>
    ),
    size
  );
}
