import { z } from 'zod';
import { RESERVED_SUBDOMAINS } from '@/lib/security/host';

export const RESERVED_SLUGS: ReadonlySet<string> = RESERVED_SUBDOMAINS;

export const slugSchema = z
  .string()
  .min(3)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, numbers and single dashes only')
  .refine((s) => !RESERVED_SLUGS.has(s), 'That page address is reserved');

export function isSlugValid(slug: string): boolean {
  return slugSchema.safeParse(slug).success;
}
