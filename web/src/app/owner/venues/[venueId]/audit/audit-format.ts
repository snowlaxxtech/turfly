export const AUDIT_FILTER_PATTERN = /^[A-Za-z0-9_.:-]{1,80}$/;

const SENSITIVE_KEY = /(token|secret|password|authorization|phone|email|utr|reference|card|pin|otp)/i;
const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_KEYS = 20;
const MAX_KEY_LENGTH = 60;
const MAX_VALUE_LENGTH = 300;

export interface AuditMetadataEntry {
  key: string;
  value: string;
  redacted: boolean;
}

export function isSafeAuditFilter(value: string | null | undefined): value is string {
  return typeof value === 'string' && AUDIT_FILTER_PATTERN.test(value.trim());
}

function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

export function formatAuditMetadata(metadata: unknown): AuditMetadataEntry[] {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return [];

  const entries: AuditMetadataEntry[] = [];
  for (const [rawKey, rawValue] of Object.entries(metadata as Record<string, unknown>)) {
    if (entries.length >= MAX_KEYS) break;
    const key = rawKey.slice(0, MAX_KEY_LENGTH);
    if (BLOCKED_KEYS.has(rawKey)) continue;

    const redacted = SENSITIVE_KEY.test(rawKey);
    const text = redacted ? '[redacted]' : stringifyValue(rawValue).slice(0, MAX_VALUE_LENGTH);
    entries.push({ key, value: text, redacted });
  }
  return entries;
}
