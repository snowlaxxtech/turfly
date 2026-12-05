#!/usr/bin/env node
/**
 * Lighthouse release gate. Run against a production build:
 *   npm run build && npm run start
 *   npm run check:lighthouse
 *
 * Set LIGHTHOUSE_BASE_URL when the server is not on :3000.
 */
import { chromium } from '@playwright/test';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';

const baseUrl = (process.env.LIGHTHOUSE_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const pages = (process.env.LIGHTHOUSE_PAGES || '/,/for-owners,/how-it-works').split(',').filter(Boolean);
const budgets = {
  performance: Number(process.env.LH_PERF || 0.8),
  accessibility: Number(process.env.LH_A11Y || 0.95),
  'best-practices': Number(process.env.LH_BP || 0.9),
  seo: Number(process.env.LH_SEO || 0.9),
  // Phase 1 baseline. Phase 7 tightens these after page/template work.
  lcp: Number(process.env.LH_LCP_MS || 3500),
  cls: Number(process.env.LH_CLS || 0.1),
  tbt: Number(process.env.LH_TBT_MS || 600),
};

const chromePath = process.env.CHROME_PATH || chromium.executablePath();
const chrome = await launch({
  chromePath,
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});

let failures = 0;
try {
  for (const path of pages) {
    const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const run = async () => {
      await fetch(url, { cache: 'no-store' }).catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 250));
      return lighthouse(url, {
        port: chrome.port,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      });
    };
    let result = await run();
    if (typeof result.lhr.categories.performance?.score !== 'number') result = await run();
    const lhr = result.lhr;
    const scores = Object.fromEntries(
      Object.entries(lhr.categories).map(([key, category]) => [key, category.score])
    );
    const lcp = lhr.audits['largest-contentful-paint']?.numericValue ?? Infinity;
    const cls = lhr.audits['cumulative-layout-shift']?.numericValue ?? Infinity;
    const tbt = lhr.audits['total-blocking-time']?.numericValue ?? Infinity;
    const violations = [];

    for (const [key, minimum] of Object.entries(budgets)) {
      if (key === 'lcp' || key === 'cls' || key === 'tbt') continue;
      const score = scores[key];
      if (typeof score !== 'number' || score < minimum) violations.push(`${key} ${score ?? 'n/a'} < ${minimum}`);
    }
    if (lcp > budgets.lcp) violations.push(`LCP ${Math.round(lcp)}ms > ${budgets.lcp}ms`);
    if (cls > budgets.cls) violations.push(`CLS ${cls.toFixed(3)} > ${budgets.cls}`);
    if (tbt > budgets.tbt) violations.push(`TBT ${Math.round(tbt)}ms > ${budgets.tbt}ms`);

    console.log(`${path}`);
    console.log(`  scores: performance ${scores.performance}, accessibility ${scores.accessibility}, best-practices ${scores['best-practices']}, seo ${scores.seo}`);
    console.log(`  metrics: LCP ${Math.round(lcp)}ms, TBT ${Math.round(tbt)}ms, CLS ${cls.toFixed(3)}`);
    if (process.env.LH_DEBUG === '1') {
      console.log('  LCP element:', JSON.stringify(lhr.audits['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node ?? null));
      console.log('  bootup:', JSON.stringify(lhr.audits['bootup-time']?.details?.items?.slice(0, 8) ?? []));
      console.log('  long tasks:', JSON.stringify(lhr.audits['long-tasks']?.details?.items?.slice(0, 8) ?? []));
    }
    if (violations.length) {
      failures += violations.length;
      for (const violation of violations) console.error(`  FAIL: ${violation}`);
    } else {
      console.log('  PASS');
    }
  }
} finally {
  await chrome.kill();
}

if (failures) process.exitCode = 1;
