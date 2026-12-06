import { randomUUID } from 'node:crypto';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export type VenueMediaKind = 'cover' | 'gallery' | 'panorama' | 'logo';

const MIME_TO_EXT: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/avif': 'avif',
};

export interface R2EnvConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicBaseUrl: string;
}

export function resolveR2Config(env: NodeJS.ProcessEnv = process.env): R2EnvConfig | null {
  const accountId = (env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = (env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = (env.R2_BUCKET_NAME || 'bookturfly-media').trim();
  const publicBaseUrl = (env.NEXT_PUBLIC_R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !publicBaseUrl) {
    return null;
  }
  try {
    const parsed = new URL(publicBaseUrl);
    if (parsed.protocol !== 'https:') return null;
  } catch {
    return null;
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicBaseUrl,
  };
}

export function isR2Configured(env: NodeJS.ProcessEnv = process.env): boolean {
  return resolveR2Config(env) !== null;
}

export function buildVenueMediaKey(input: {
  venueId: string;
  kind: VenueMediaKind;
  contentType: string;
  now?: number;
  suffix?: string;
}): string {
  const ext = MIME_TO_EXT[input.contentType] || 'webp';
  const stamp = input.now ?? Date.now();
  const id = (input.suffix || randomUUID()).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
  return `venues/${input.venueId}/${input.kind}-${stamp}-${id}.${ext}`;
}

export async function createR2PresignedUpload(input: {
  venueId: string;
  kind: VenueMediaKind;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<{
  uploadUrl: string;
  publicUrl: string;
  key: string;
  contentType: string;
}> {
  const config = resolveR2Config();
  if (!config) {
    throw new Error('r2_not_configured');
  }

  const contentType = MIME_TO_EXT[input.contentType] ? input.contentType : 'image/webp';
  const key = buildVenueMediaKey({
    venueId: input.venueId,
    kind: input.kind,
    contentType,
  });

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  const command = new PutObjectCommand({
    Bucket: config.bucketName,
    Key: key,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: input.expiresInSeconds ?? 60,
  });

  return {
    uploadUrl,
    publicUrl: `${config.publicBaseUrl}/${key}`,
    key,
    contentType,
  };
}
