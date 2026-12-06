#!/usr/bin/env node
/**
 * Bulk-submit all live BookTurfly sitemap URLs to IndexNow (Bing, Yandex, Seznam, Naver).
 *
 * Usage:
 *   npm run seo:indexnow
 *   npm run seo:indexnow -- --dry-run
 *   npm run seo:indexnow -- --host=bookturfly.in
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const INDEXNOW_KEY = 'd6363a94bae541099002922bbb7af704';
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/IndexNow';

const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const webRoot = resolve(scriptDir, '..');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const hostArg = args.find((a) => a.startsWith('--host='))?.slice('--host='.length);
const host = (hostArg || 'bookturfly.in').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
const baseUrl = `https://${host}`;
const keyLocation = `${baseUrl}/${INDEXNOW_KEY}.txt`;

const localKeyPath = join(webRoot, 'public', `${INDEXNOW_KEY}.txt`);
const localKey = readFileSync(localKeyPath, 'utf8').trim();
if (localKey !== INDEXNOW_KEY) {
  console.error(`Local key file ${localKeyPath} does not match INDEXNOW_KEY.`);
  process.exit(1);
}

function extractLocUrls(xml) {
  const urls = [];
  const seen = new Set();
  for (const match of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
    const url = match[1].replace(/&amp;/g, '&').trim();
    if (!url || seen.has(url)) continue;
    try {
      const parsed = new URL(url);
      if (parsed.hostname.toLowerCase() !== host.toLowerCase()) continue;
      seen.add(url);
      urls.push(parsed.toString());
    } catch {
      // ignore invalid loc
    }
  }
  return urls;
}

async function main() {
  console.log(`Verifying live key file at ${keyLocation} ...`);
  const keyRes = await fetch(keyLocation, { cache: 'no-store' });
  const liveKey = (await keyRes.text()).trim();
  if (!keyRes.ok || liveKey !== INDEXNOW_KEY) {
    console.error(
      `Live key verification failed (HTTP ${keyRes.status}). Deploy public/${INDEXNOW_KEY}.txt first so ${keyLocation} returns "${INDEXNOW_KEY}".`
    );
    process.exit(1);
  }
  console.log('Key file verified (HTTP 200).');

  const sitemapUrl = `${baseUrl}/sitemaps/main.xml`;
  console.log(`Fetching indexable URLs from ${sitemapUrl} ...`);
  const sitemapRes = await fetch(sitemapUrl, { cache: 'no-store' });
  if (!sitemapRes.ok) {
    console.error(`Failed to fetch ${sitemapUrl} (HTTP ${sitemapRes.status}).`);
    process.exit(1);
  }

  const urlList = extractLocUrls(await sitemapRes.text());
  if (urlList.length === 0) {
    console.error('No URLs found in sitemap.');
    process.exit(1);
  }
  console.log(`Collected ${urlList.length} URLs for host "${host}".`);

  const payload = {
    host,
    key: INDEXNOW_KEY,
    keyLocation,
    urlList,
  };

  if (dryRun) {
    console.log('--dry-run enabled; payload preview:');
    console.log(JSON.stringify({ ...payload, urlList: urlList.slice(0, 10), totalUrls: urlList.length }, null, 2));
    return;
  }

  console.log(`Submitting ${urlList.length} URLs to ${INDEXNOW_ENDPOINT} ...`);
  const submitRes = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const responseText = await submitRes.text().catch(() => '');

  if (submitRes.status === 200 || submitRes.status === 202) {
    console.log(`SUCCESS: IndexNow accepted ${urlList.length} URLs (HTTP ${submitRes.status}).`);
    return;
  }

  console.error(`IndexNow returned HTTP ${submitRes.status}: ${responseText || 'No response body'}`);
  process.exit(1);
}

main().catch((err) => {
  console.error('IndexNow submission error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
