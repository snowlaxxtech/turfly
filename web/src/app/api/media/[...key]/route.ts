import { NextResponse } from 'next/server';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { resolveR2Config } from '@/lib/storage/r2';

export const dynamic = 'force-dynamic';

const SAFE_MEDIA_KEY_RE =
  /^venues\/[0-9a-f-]{36}\/(?:cover|gallery|panorama|logo)-[0-9]+-[A-Za-z0-9_-]+\.(?:webp|jpg|jpeg|png|avif)$/i;

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ key: string[] }> },
) {
  const { key: segments } = await ctx.params;
  const key = Array.isArray(segments) ? segments.join('/') : '';
  if (!SAFE_MEDIA_KEY_RE.test(key)) {
    return new NextResponse('Not found', { status: 404 });
  }

  const config = resolveR2Config();
  if (!config) {
    return new NextResponse('Media storage unavailable', { status: 503 });
  }

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  try {
    const obj = await client.send(
      new GetObjectCommand({
        Bucket: config.bucketName,
        Key: key,
      }),
    );
    if (!obj.Body) {
      return new NextResponse('Not found', { status: 404 });
    }
    const bytes = await obj.Body.transformToByteArray();
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        'Content-Type': obj.ContentType || 'image/webp',
        'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
