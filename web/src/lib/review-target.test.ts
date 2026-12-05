import { describe, expect, it } from 'vitest';
import { resolveReviewQrTarget } from '@/components/growth/review-target';

describe('resolveReviewQrTarget', () => {
  it('accepts an allow-listed Google review URL and keeps it unchanged', () => {
    const result = resolveReviewQrTarget('https://g.page/r/example-business/review');

    expect(result).toEqual({
      ok: true,
      target: {
        url: 'https://g.page/r/example-business/review',
        mode: 'review_url',
      },
    });
  });

  it('accepts a Place ID and builds Google’s write-review URL', () => {
    const result = resolveReviewQrTarget('ChIJN1t_tDeuEmsRUsoyG83frY4');

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.target.mode).toBe('place_id');
    expect(result.target.url).toBe(
      'https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4'
    );
  });

  it('rejects HTTP links', () => {
    const result = resolveReviewQrTarget('http://g.page/r/example-business/review');

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/HTTPS/i);
  });

  it('rejects non-Google hosts', () => {
    const result = resolveReviewQrTarget('https://example.com/review');

    expect(result.ok).toBe(false);
  });

  it('rejects a lookalike Google host', () => {
    const result = resolveReviewQrTarget('https://google.com.example.net/review');

    expect(result.ok).toBe(false);
  });

  it('rejects credential-bearing URLs', () => {
    const result = resolveReviewQrTarget('https://user:pass@g.page/r/example/review');

    expect(result.ok).toBe(false);
  });

  it('rejects empty input', () => {
    expect(resolveReviewQrTarget('').ok).toBe(false);
    expect(resolveReviewQrTarget('   ').ok).toBe(false);
  });

  it('rejects free text and invalid Place IDs', () => {
    expect(resolveReviewQrTarget('my review page').ok).toBe(false);
    expect(resolveReviewQrTarget('hello').ok).toBe(false);
  });

  it('rejects script-like schemes', () => {
    expect(resolveReviewQrTarget('javascript:alert(1)').ok).toBe(false);
    expect(resolveReviewQrTarget('data:text/html,hi').ok).toBe(false);
  });
});
