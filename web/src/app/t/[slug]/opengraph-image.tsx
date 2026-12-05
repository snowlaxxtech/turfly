import { ImageResponse } from 'next/og';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { sportName } from '@/lib/domain';
import {
  createDefaultSiteConfig,
  resolveSiteConfigFromBranding,
  resolveSiteTheme,
  SITE_TEMPLATES,
} from '@/lib/venue-site';
import { isSafePublicImageUrl } from '@/lib/url-safety';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Turfly venue booking page';

export default async function VenueOpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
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
  const hero = isSafePublicImageUrl(config.media.heroImageUrl) ? config.media.heroImageUrl : null;
  const sports = (venue?.sports || []).slice(0, 3).map((sport) => sportName(sport)).join(' / ');
  const area = [venue?.locality, venue?.city].filter(Boolean).join(', ');
  const name = venue?.name || 'Book your next game';
  const titleSize = name.length > 34 ? 48 : name.length > 24 ? 58 : 70;
  const price = Number(venue?.starting_price_paise || 0);
  const background = hero ? '#07100c' : theme.colors.heroBackground;
  const foreground = hero ? '#ffffff' : theme.colors.heroForeground;
  const muted = hero ? '#d5e0d8' : theme.colors.heroMuted;
  const templateName = SITE_TEMPLATES[config.templateId].name;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          background,
          color: foreground,
          padding: '62px 68px',
          position: 'relative',
          fontFamily: 'Arial, sans-serif',
        }}
      >
        {hero ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={hero}
            alt=""
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.5 }}
          />
        ) : null}
        {hero ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              background: 'linear-gradient(180deg, rgba(4,15,10,0.22), rgba(4,15,10,0.96))',
            }}
          />
        ) : null}

        <div style={{ position: 'absolute', top: 62, left: 68, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ fontSize: 26, letterSpacing: 4, textTransform: 'uppercase', color: theme.accent, fontWeight: 700 }}>
            Turfly
          </div>
          <div
            style={{
              fontSize: 18,
              letterSpacing: 2,
              textTransform: 'uppercase',
              color: muted,
              border: `1px solid ${theme.accent}`,
              padding: '7px 12px',
              borderRadius: 999,
            }}
          >
            {templateName}
          </div>
        </div>

        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 24, letterSpacing: 4, textTransform: 'uppercase', color: theme.accent, fontWeight: 700 }}>
            {area || 'Sports venues across India'}
          </div>
          <div style={{ marginTop: 18, fontSize: titleSize, lineHeight: 1.02, fontWeight: 800, maxWidth: 980 }}>
            {name}
          </div>
          <div style={{ marginTop: 20, fontSize: 28, color: muted, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {sports
              ? sports.split(' / ').map((sport) => (
                  <div
                    key={sport}
                    style={{
                      border: `1px solid ${theme.accent}`,
                      color: foreground,
                      padding: '7px 14px',
                      borderRadius: 999,
                      fontSize: 22,
                    }}
                  >
                    {sport}
                  </div>
                ))
              : 'Live availability and pay at the venue'}
          </div>
          <div style={{ marginTop: 30, display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                background: theme.accent,
                color: theme.accentForeground,
                padding: '14px 24px',
                borderRadius: 14,
                fontWeight: 800,
                fontSize: 26,
              }}
            >
              {price > 0 ? `From Rs ${Math.round(price / 100)}/hr` : 'Live availability'}
            </div>
            <div style={{ fontSize: 24, color: muted }}>turfly.in</div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
