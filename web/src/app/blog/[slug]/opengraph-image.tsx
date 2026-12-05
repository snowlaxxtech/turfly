import { ImageResponse } from 'next/og';
import { getBlogArticle, type BlogArticle } from '@/lib/blog/articles';
import { SITE_CONFIG } from '@/lib/site-config';

export const runtime = 'edge';
export const size = { width: 1200, height: 675 };
export const contentType = 'image/png';
export const alt = 'BookTurfly editorial playbook for Indian turf owners';

type ExtendedArticle = BlogArticle & {
  authorRole?: string;
  trendTag?: string;
};

function resolveAuthorName(author?: string): string {
  if (!author || author === 'BookTurfly Editorial Team') {
    return SITE_CONFIG.founderName;
  }
  return author;
}

export default async function BlogArticleOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getBlogArticle(slug) as ExtendedArticle | undefined;

  const title =
    article?.title ?? 'Direct Booking & Growth Playbooks for Indian Turf Owners';
  const category = article?.category ?? 'Owner Playbook';
  const readMinutes = article?.readMinutes ?? 5;
  const authorName = resolveAuthorName(article?.author);
  const authorRole = article?.authorRole ?? `${SITE_CONFIG.founderRole}, ${SITE_CONFIG.brandName}`;
  const trendTag = article?.trendTag;

  const titleFontSize =
    title.length > 82 ? 40 : title.length > 58 ? 46 : 54;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: '#F7F5F0',
          color: '#151817',
          padding: '34px',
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
          {/* Left Deep Turf Green architectural bar */}
          <div
            style={{
              width: '14px',
              height: '100%',
              background: '#14533C',
              display: 'flex',
              flexShrink: 0,
            }}
          />

          {/* Editorial content area */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: '46px 54px 44px 52px',
            }}
          >
            {/* Top row: category + brand */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    background: '#EEF4F0',
                    border: '1px solid #CFE0D6',
                    color: '#14533C',
                    borderRadius: '999px',
                    padding: '9px 20px',
                    fontSize: '18px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                  }}
                >
                  {category}
                </div>
                {trendTag ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      background: '#F7F5F0',
                      border: '1px solid #E4DFD5',
                      color: '#525C57',
                      borderRadius: '999px',
                      padding: '9px 18px',
                      fontSize: '17px',
                      fontWeight: 600,
                    }}
                  >
                    {trendTag}
                  </div>
                ) : null}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontSize: '20px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#14533C',
                }}
              >
                <div
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '999px',
                    background: '#14533C',
                    display: 'flex',
                  }}
                />
                <span>BOOKTURFLY</span>
              </div>
            </div>

            {/* Middle: Article Title */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                marginTop: '18px',
                marginBottom: '18px',
              }}
            >
              <div
                style={{
                  fontSize: `${titleFontSize}px`,
                  fontWeight: 800,
                  lineHeight: 1.14,
                  letterSpacing: '-0.03em',
                  color: '#151817',
                  maxWidth: '980px',
                }}
              >
                {title}
              </div>
              <div
                style={{
                  marginTop: '20px',
                  fontSize: '22px',
                  lineHeight: 1.4,
                  color: '#525C57',
                  fontWeight: 500,
                }}
              >
                0% commission direct booking playbooks for Indian sports venues
              </div>
            </div>

            {/* Bottom bar: Founder byline + read time + domain */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderTop: '2px solid #EFEBE2',
                paddingTop: '26px',
                width: '100%',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '999px',
                    background: '#14533C',
                    color: '#F7F5F0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '21px',
                    fontWeight: 800,
                    letterSpacing: '0.02em',
                  }}
                >
                  BT
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <div
                    style={{
                      fontSize: '22px',
                      fontWeight: 700,
                      color: '#151817',
                    }}
                  >
                    {authorName}
                  </div>
                  <div
                    style={{
                      fontSize: '17px',
                      color: '#525C57',
                      marginTop: '2px',
                    }}
                  >
                    {authorRole}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    background: '#F7F5F0',
                    border: '1px solid #E4DFD5',
                    borderRadius: '999px',
                    padding: '10px 18px',
                    fontSize: '18px',
                    fontWeight: 600,
                    color: '#525C57',
                  }}
                >
                  {readMinutes} min read
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    background: '#14533C',
                    color: '#FFFFFF',
                    borderRadius: '999px',
                    padding: '10px 22px',
                    fontSize: '19px',
                    fontWeight: 700,
                  }}
                >
                  {SITE_CONFIG.brandDomain}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    size
  );
}
