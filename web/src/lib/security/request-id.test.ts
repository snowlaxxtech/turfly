import { describe, expect, it } from 'vitest';
import {
  REQUEST_ID_HEADER,
  newRequestId,
  resolveRequestId,
  sanitizeRequestId,
  withRequestId,
} from './request-id';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('request ids', () => {
  it('generates UUID-shaped correlation ids', () => {
    expect(newRequestId()).toMatch(UUID_RE);
  });

  it('propagates a bounded, header-safe upstream id', () => {
    const id = 'req_abc123-4567';
    expect(sanitizeRequestId(id)).toBe(id);
    expect(resolveRequestId(new Headers({ [REQUEST_ID_HEADER]: id }))).toBe(id);
  });

  it('rejects control characters, short values and oversized ids', () => {
    expect(sanitizeRequestId('short')).toBeNull();
    expect(sanitizeRequestId('bad\r\nvalue')).toBeNull();
    expect(sanitizeRequestId('x'.repeat(129))).toBeNull();
    expect(sanitizeRequestId('')).toBeNull();
  });

  it('mints a replacement when the inbound id is invalid', () => {
    const generated = resolveRequestId(new Headers({ [REQUEST_ID_HEADER]: 'bad value' }));
    expect(generated).toMatch(UUID_RE);
    expect(generated).not.toContain('bad value');
  });

  it('copies request headers without mutating the source', () => {
    const source = new Headers({ host: 'example.com', cookie: 'a=b' });
    const next = withRequestId(source, 'req_abc123-4567');
    expect(next.get(REQUEST_ID_HEADER)).toBe('req_abc123-4567');
    expect(next.get('host')).toBe('example.com');
    expect(next.get('cookie')).toBe('a=b');
    expect(source.get(REQUEST_ID_HEADER)).toBeNull();
  });
});
