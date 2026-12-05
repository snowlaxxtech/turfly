import { describe, expect, it, vi } from 'vitest';
import { annotateSpan, withSpan } from './tracing';

describe('span helpers', () => {
  it('runs successfully with the default no-op tracer', async () => {
    const result = await withSpan('booking.confirm', async () => 'ok', {
      attributes: { 'turfly.operation': 'booking.confirm' },
    });
    expect(result).toBe('ok');
  });

  it('rethrows operation errors', async () => {
    await expect(
      withSpan('booking.confirm', async () => {
        throw new Error('failed');
      })
    ).rejects.toThrow('failed');
  });

  it('annotates spans with correlation ids only', () => {
    const setAttribute = vi.fn();
    annotateSpan({ setAttribute } as unknown as Parameters<typeof annotateSpan>[0], {
      request_id: 'req_abc123-4567',
      booking_id: '11111111-1111-4111-8111-111111111111',
      venue_id: undefined as unknown as string,
    });
    expect(setAttribute).toHaveBeenCalledWith('turfly.request_id', 'req_abc123-4567');
    expect(setAttribute).toHaveBeenCalledWith(
      'turfly.booking_id',
      '11111111-1111-4111-8111-111111111111'
    );
    expect(setAttribute).toHaveBeenCalledTimes(2);
  });
});
