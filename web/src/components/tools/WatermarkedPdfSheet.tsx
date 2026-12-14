'use client';

import { BRAND_CONFIG } from '@/config/brand';

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface WatermarkedPdfOptions {
  title: string;
  subtitle?: string;
  bodyHtml: string;
  landscape?: boolean;
}

/**
 * Opens an isolated print/PDF document with ZERO website navigation, footers, or
 * broken dark-mode CSS. Includes a repeating -35deg diagonal "BookTurfly.in"
 * background watermark (~7% opacity) and a neat branded footer strip.
 */
export function openWatermarkedPdfPrint({
  title,
  subtitle = '',
  bodyHtml,
  landscape = false,
}: WatermarkedPdfOptions): boolean {
  if (typeof window === 'undefined') return false;

  const watermarkTileSvg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="220" viewBox="0 0 280 220">
      <text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle"
        transform="rotate(-35 140 110)"
        fill="#0F172A" fill-opacity="0.07"
        font-family="system-ui, -apple-system, Segoe UI, sans-serif"
        font-size="24" font-weight="800" letter-spacing="2">
        ${BRAND_CONFIG.watermarkText}
      </text>
    </svg>`
  );

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} | ${BRAND_CONFIG.name}</title>
  <style>
    @page {
      size: A4 ${landscape ? 'landscape' : 'portrait'};
      margin: 14mm;
    }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0F172A;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    }
    .sheet {
      position: relative;
      min-height: calc(100vh - 8mm);
      padding: 24px 28px 64px;
      border: 1.5px solid #E2E8F0;
      border-radius: 14px;
      overflow: hidden;
      background-color: #ffffff;
      background-image: url("data:image/svg+xml,${watermarkTileSvg}");
      background-repeat: repeat;
    }
    .header {
      border-bottom: 2px solid #0B3D2E;
      padding-bottom: 14px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .brand-tag {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #14532D;
      margin: 0 0 4px;
    }
    h1 {
      margin: 0;
      font-size: 22px;
      font-weight: 800;
      color: #0F172A;
      line-height: 1.15;
    }
    .subtitle {
      margin: 4px 0 0;
      font-size: 12px;
      color: #475569;
    }
    .content {
      position: relative;
      z-index: 1;
    }
    .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    .card {
      border: 1px solid #CBD5E1;
      border-radius: 10px;
      padding: 12px 14px;
      background: rgba(255, 255, 255, 0.92);
    }
    .label {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #475569;
      margin: 0;
    }
    .value {
      font-size: 18px;
      font-weight: 800;
      color: #0F172A;
      margin: 4px 0 0;
    }
    .muted { font-size: 11px; color: #475569; margin: 4px 0 0; line-height: 1.45; }
    .match-box {
      border: 1px solid #94A3B8;
      border-radius: 8px;
      padding: 8px 10px;
      background: rgba(255, 255, 255, 0.94);
      margin-bottom: 8px;
    }
    .match-title { font-size: 9px; font-weight: 800; text-transform: uppercase; color: #64748B; margin: 0 0 4px; }
    .team { font-size: 12px; font-weight: 700; color: #0F172A; margin: 0; }
    .vs { font-size: 10px; font-weight: 800; color: #16A34A; margin: 2px 0; }
    .qr-wrap {
      text-align: center;
      padding: 20px;
      border: 2px solid #0B3D2E;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.95);
      max-width: 380px;
      margin: 12px auto;
    }
    .qr-wrap img { width: 260px; height: 260px; display: block; margin: 0 auto; }
    .footer-strip {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      padding: 10px 28px;
      background: #0F172A;
      color: #F8FAFC;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      font-weight: 700;
    }
    .footer-strip span.accent { color: #4ADE80; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <p class="brand-tag">${BRAND_CONFIG.name} · Free Turf Owner Sheet</p>
        <h1>${escapeHtml(title)}</h1>
        ${subtitle ? `<p class="subtitle">${escapeHtml(subtitle)}</p>` : ''}
      </div>
      <div style="text-align:right;font-size:11px;color:#475569;font-weight:600;">
        ${BRAND_CONFIG.domain}
      </div>
    </div>
    <div class="content">${bodyHtml}</div>
    <div class="footer-strip">
      <span><span class="accent">${BRAND_CONFIG.poweredByText}</span> · 0% Commission Turf Booking Software</span>
      <span>${BRAND_CONFIG.phoneDisplay}</span>
    </div>
  </div>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return false;
  }
  doc.open();
  doc.write(html);
  doc.close();

  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // ignore
    }
    window.setTimeout(() => iframe.remove(), 4000);
  }, 350);

  return true;
}

export { escapeHtml };
