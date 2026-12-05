import { getRequestHostContext } from '@/lib/host';

export const dynamic = 'force-dynamic';

const CONTACT = 'mailto:founder@bookturfly.in';
const EXPIRES = '2027-12-31T00:00:00.000Z';

export async function GET() {
  const context = await getRequestHostContext();
  const canonical = `${context.baseUrl}/.well-known/security.txt`;
  const policy = `${context.baseUrl}/privacy`;
  const body = [
    '# BookTurfly security contact.',
    `Contact: ${CONTACT}`,
    `Expires: ${EXPIRES}`,
    'Preferred-Languages: en, hi',
    `Canonical: ${canonical}`,
    `Policy: ${policy}`,
    '',
  ].join('\n');
  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=86400',
      'x-content-type-options': 'nosniff',
    },
  });
}
