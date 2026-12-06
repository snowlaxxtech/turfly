import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = join(process.cwd(), 'src');

function readSrc(relativePath: string): string {
  return readFileSync(join(SRC_ROOT, relativePath), 'utf8');
}

describe('mobile responsive invariants (iOS & Android, 320px+)', () => {
  it('configures edge-to-edge viewport without blocking pinch-zoom accessibility', () => {
    const layout = readSrc('app/layout.tsx');
    expect(layout).toContain("width: 'device-width'");
    expect(layout).toContain('initialScale: 1');
    expect(layout).toContain("viewportFit: 'cover'");
    expect(layout).not.toMatch(/userScalable\s*:\s*false/);
    expect(layout).not.toMatch(/maximumScale\s*:\s*1\b/);
  });

  it('enforces iOS anti-zoom, overflow guards, safe-area container insets, and touch ergonomics in globals.css', () => {
    const css = readSrc('app/globals.css');
    expect(css).toContain('overflow-x: clip;');
    expect(css).toContain('scroll-padding-top: 5rem;');
    expect(css).toContain('-webkit-text-size-adjust: 100%;');
    expect(css).toContain('touch-action: manipulation;');
    expect(css).toContain('font-size: max(16px, 1em);');
    expect(css).toContain('env(safe-area-inset-left)');
    expect(css).toContain('env(safe-area-inset-right)');
    expect(css).toContain('env(safe-area-inset-bottom)');
    expect(css).toContain("input[type='range']::-webkit-slider-thumb");
    expect(css).toContain("input[type='range']::-moz-range-thumb");
    expect(css).toContain('.mobile-scroll-x');
  });

  it('keeps fixed mobile bars, drawers, and footers safe-area aware for iPhone and Android gesture bars', () => {
    const filesRequiringSafeAreaBottom = [
      'components/shell/DashboardShell.tsx',
      'components/common/Chrome.tsx',
      'components/consent/CookieConsentBanner.tsx',
      'components/booking/BookingSummaryCard.tsx',
      'components/venue/VenueBookingDock.tsx',
      'components/venue/BookingWidget.tsx',
      'components/venue-templates/shared/TemplateChrome.tsx',
    ];

    for (const file of filesRequiringSafeAreaBottom) {
      const content = readSrc(file);
      expect(content, `${file} must respect env(safe-area-inset-bottom)`).toContain(
        'env(safe-area-inset-bottom)'
      );
    }
  });

  it('keeps mobile touch controls at least 44px across the booking funnel and free owner tools', () => {
    const touchCheckedFiles = [
      'components/booking/DateRail.tsx',
      'components/booking/SlotGrid.tsx',
      'components/booking/RazorpayUpiCheckout.tsx',
      'components/booking/BookingPass.tsx',
      'components/home/HomePricingSavings.tsx',
      'components/home/LiveTurfSitePreview.tsx',
      'app/tools/review-qr/ReviewQrTool.tsx',
      'app/tools/whatsapp-slot-generator/WhatsAppSlotGenerator.tsx',
    ];

    for (const file of touchCheckedFiles) {
      const content = readSrc(file);
      expect(content, `${file} should include >=44px mobile touch targets`).toMatch(
        /\bmin-h-1[12]\b|\bh-1[12]\b/
      );
    }
  });
});
