import type { ParsedEnv } from './env';
import { parseEnv } from './env';

let cached: ParsedEnv | null = null;

export function getEnv(): ParsedEnv {
  if (!cached) cached = parseEnv();
  return cached;
}

export function isSupabaseConfigured(): boolean {
  return getEnv().supabaseConfigured;
}

export function rootDomain(): string {
  return getEnv().env.ROOT_DOMAIN || 'turfly.app';
}
