#!/usr/bin/env node
/**
 * Lightweight initial-load weight check. No dependencies and no browser.
 *
 * Usage:
 *   node scripts/check-web-perf.mjs [baseUrl] [--strict]
 *
 * It fetches a few public pages, sums the uncompressed bytes of the HTML,
 * referenced JS chunks and stylesheets, and reports per-page timings. Without
 * `--strict` it is a report; with `--strict` (or PERF_STRICT=1) it exits
 * non-zero when a budget is exceeded. Budgets are in KB and can be overridden:
 *
 *   PERF_BUDGET_HTML_KB, PERF_BUDGET_JS_KB, PERF_BUDGET_CSS_KB, PERF_BUDGET_TOTAL_KB
 *
 * Development servers are expected to be much heavier than production. Run
 * `npm run build && npm run start` and lower the budgets for a release gate.
 */
const baseUrl = (process.argv[2] || process.env.E2E_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const strict = process.argv.includes('--strict') || process.env.PERF_STRICT === '1';
const pages = ['/', '/explore', '/demo/venue', '/about'];

const KB = 1024;
const budgets = {
  html: Number(process.env.PERF_BUDGET_HTML_KB || 500) * KB,
  js: Number(process.env.PERF_BUDGET_JS_KB || 5000) * KB,
  css: Number(process.env.PERF_BUDGET_CSS_KB || 800) * KB,
  total: Number(process.env.PERF_BUDGET_TOTAL_KB || 6000) * KB,
};

function unique(values) {
  return Array.from(new Set(values));
}

function extractAssets(html, pageUrl) {
  const scripts = [];
  const stylesheets = [];
  for (const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    scripts.push(new URL(match[1], pageUrl).href);
  }
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const href = tag.match(/\bhref=["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    const rel = tag.match(/\brel=["']([^"']+)["']/i)?.[1] || '';
    if (/\bstylesheet\b/i.test(rel) || (/\bpreload\b/i.test(rel) && /\bas=["']style["']/i.test(tag))) {
      stylesheets.push(new URL(href, pageUrl).href);
    }
  }
  return { scripts: unique(scripts), stylesheets: unique(stylesheets) };
}

async function fetchBytes(url) {
  const response = await fetch(url, {
    headers: { 'accept-encoding': 'identity', 'cache-control': 'no-cache' },
  });
  const body = await response.arrayBuffer();
  return { status: response.status, bytes: body.byteLength, url };
}

function formatBytes(bytes) {
  if (bytes >= KB * KB) return `${(bytes / (KB * KB)).toFixed(2)} MB`;
  return `${(bytes / KB).toFixed(1)} kB`;
}

async function measure(path) {
  const url = `${baseUrl}${path}`;
  const started = performance.now();
  const response = await fetch(url, { headers: { 'cache-control': 'no-cache' } });
  const html = await response.text();
  const ttfb = performance.now() - started;
  const htmlBytes = Buffer.byteLength(html, 'utf8');

  if (response.status !== 200) {
    return { path, status: response.status, error: `expected 200, got ${response.status}` };
  }

  const { scripts, stylesheets } = extractAssets(html, url);
  const [js, css] = await Promise.all([
    Promise.all(scripts.map((asset) => fetchBytes(asset))),
    Promise.all(stylesheets.map((asset) => fetchBytes(asset))),
  ]);

  const failed = [...js, ...css].filter((asset) => asset.status !== 200);
  if (failed.length > 0) {
    return {
      path,
      status: response.status,
      error: `asset fetch failed: ${failed.map((asset) => `${asset.url} (${asset.status})`).join(', ')}`,
    };
  }

  const jsBytes = js.reduce((total, asset) => total + asset.bytes, 0);
  const cssBytes = css.reduce((total, asset) => total + asset.bytes, 0);

  const violations = [];
  if (htmlBytes > budgets.html) violations.push(`HTML ${formatBytes(htmlBytes)} > ${formatBytes(budgets.html)}`);
  if (jsBytes > budgets.js) violations.push(`JS ${formatBytes(jsBytes)} > ${formatBytes(budgets.js)}`);
  if (cssBytes > budgets.css) violations.push(`CSS ${formatBytes(cssBytes)} > ${formatBytes(budgets.css)}`);
  if (htmlBytes + jsBytes + cssBytes > budgets.total) {
    violations.push(`total ${formatBytes(htmlBytes + jsBytes + cssBytes)} > ${formatBytes(budgets.total)}`);
  }

  return {
    path,
    status: response.status,
    htmlBytes,
    jsBytes,
    jsCount: scripts.length,
    cssBytes,
    cssCount: stylesheets.length,
    totalBytes: htmlBytes + jsBytes + cssBytes,
    ttfbMs: Math.round(ttfb),
    violations,
  };
}

const results = [];
for (const path of pages) {
  try {
    results.push(await measure(path));
  } catch (error) {
    results.push({ path, status: 0, error: error instanceof Error ? error.message : String(error) });
  }
}

const header = ['page', 'status', 'html', 'js', 'css', 'total', 'ttfb'];
console.log(header.join('\t'));
for (const result of results) {
  if (result.error) {
    console.log(`${result.path}\t${result.status}\tERROR: ${result.error}`);
    continue;
  }
  console.log(
    [
      result.path,
      result.status,
      formatBytes(result.htmlBytes),
      `${formatBytes(result.jsBytes)} (${result.jsCount})`,
      `${formatBytes(result.cssBytes)} (${result.cssCount})`,
      formatBytes(result.totalBytes),
      `${result.ttfbMs}ms`,
    ].join('\t')
  );
  if (result.violations.length > 0) {
    console.log(`  ${strict ? 'OVER BUDGET' : 'note'}: ${result.violations.join('; ')}`);
  }
}

console.log('');
console.log(
  `budgets: HTML ${formatBytes(budgets.html)}, JS ${formatBytes(budgets.js)}, CSS ${formatBytes(budgets.css)}, total ${formatBytes(budgets.total)} (uncompressed)`
);

const hardFailures = results.filter((result) => result.error);
const budgetFailures = results.filter((result) => result.violations?.length > 0);
if (hardFailures.length > 0 || (strict && budgetFailures.length > 0)) {
  process.exitCode = 1;
}
