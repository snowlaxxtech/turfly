import { z } from 'zod';

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  ROOT_DOMAIN: z.string().min(1).optional(),
  PAYMENT_MODE: z.enum(['unconfigured', 'mock', 'live']).default('unconfigured'),
  PAYMENT_PROVIDER: z.string().optional(),
  PAYMENT_PROVIDER_API_BASE: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function rawEnv(): Record<string, string | undefined> {
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
    ROOT_DOMAIN: process.env.ROOT_DOMAIN || process.env.NEXT_PUBLIC_ROOT_DOMAIN || undefined,
    PAYMENT_MODE: process.env.PAYMENT_MODE || undefined,
    PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER || undefined,
    PAYMENT_PROVIDER_API_BASE: process.env.PAYMENT_PROVIDER_API_BASE || undefined,
  };
}

export interface ParsedEnv {
  env: Env;
  /** Supabase is considered configured only when URL + anon key are present. */
  supabaseConfigured: boolean;
  paymentConfigured: boolean;
}

export function parseEnv(source = rawEnv()): ParsedEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(
      `Invalid environment configuration: ${parsed.error.issues
        .map((i) => i.path.join('.') + ' ' + i.message)
        .join('; ')}`
    );
  }
  const env = parsed.data;
  const supabaseKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const supabaseConfigured = Boolean(env.NEXT_PUBLIC_SUPABASE_URL && supabaseKey);
  const paymentMode = env.PAYMENT_MODE;
  const paymentConfigured =
    paymentMode === 'live' && Boolean(env.PAYMENT_PROVIDER && env.PAYMENT_PROVIDER_API_BASE);
  // Explicit refusal: mock mode cannot run outside local development.
  if (paymentMode === 'mock' && process.env.NODE_ENV === 'production') {
    throw new Error('PAYMENT_MODE=mock is not allowed in production builds.');
  }
  return { env, supabaseConfigured, paymentConfigured };
}
