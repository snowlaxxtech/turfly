/**
 * Shared job vocabulary and pure helpers. Safe for any runtime.
 *
 * The producer/consumer service and worker auth are server-only; import them
 * directly from './service' and './auth' in route handlers or server actions.
 */
export * from './types';
export * from './backoff';
export * from './idempotency';
